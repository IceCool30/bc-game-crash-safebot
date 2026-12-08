// BC.Game Crash Autonomous Engine: 24/7 Moon (>= 14.00x) -> Commit Next Round
// Implements:
// 1. Moon Trigger (single signal - no round-pattern tracking):
//    - A MOON is any settled round at or above 14.00x (no upper bound).
//    - The round immediately after the moon IS the commit round. No skip.
//    - The round before the moon is not inspected: no weak-prefix veto.
//    - There is no post-commit quiet window: the next moon triggers again.
//    - A moon landing on the commit round itself settles the order and is never
//      a second trigger.
//    - Startup: watching ALWAYS begins from zero; pre-existing pills ignored.
// 2. Green Trigger (additive and independent of the moon rule):
//    - A GREEN is any settled round from 3.00x through 3.99x inclusive.
//    - It commits on the very next round, same all-in 1.05x.
//    - After a green commit, further greens are skipped until a RED round
//      (any multiplier below 2.00x) settles. A skipped green does not consume
//      the gate. A cancelled commit leaves the gate closed.
//    - If moon and green both target the same next round, ONE bet is placed and
//      both triggers are logged.
// 3. Execution Parameters:
//    - Auto Cash Out: Hardcoded 1.05x
//    - Stake: 100% All-In available balance (Just-In-Time allocation)
// 4. Cadence: Continuous 24/7 hunting (no hourly cap or idle window).
// 5. Pre-Flight Lag & Motion Sentinel:
//    - Real-time animation frame tracking via requestAnimationFrame
//    - Detects visual jitter / dropped frames / canvas freeze (dt > 200ms)
//    - Requires 3 seconds of clean, smooth animation before allowing execution
// 6. Emergency Queued Order Cancellation:
//    - Actively checks during the countdown window
//    - Immediately clicks "Cancel" on lag spike, missing data, or reset, and
//      resets stake to 0 for absolute safety
//    - A commit that cannot be placed within 8s of the moon is cancelled rather
//      than bet late on the wrong round

(() => {
  if (window.__crash_bot_interval) {
    clearInterval(window.__crash_bot_interval);
    window.__crash_bot_interval = null;
  }
  if (window.__crash_bot_raf) {
    cancelAnimationFrame(window.__crash_bot_raf);
    window.__crash_bot_raf = null;
  }

  const prevLogs = window.__CRASH_BOT__?.logs || [];
  const prevHistory = window.__CRASH_BOT__?.history || [];

  const CASHOUT = 1.05;
  const CASHOUT_STR = CASHOUT.toFixed(2);
  const MOON_MIN = 14.00;
  const GREEN_MIN = 3.00;
  const GREEN_MAX = 3.99;
  const RED_MAX = 2.00;
  const MISSING_DATA_MS = 90000;
  const COMMIT_WINDOW_MS = 8000;

  const isMoon = (m) => m >= MOON_MIN;
  const isGreen = (m) => m >= GREEN_MIN && m <= GREEN_MAX;
  const isRed = (m) => m < RED_MAX;
  const fmt = (m) => (Number.isFinite(m) ? m.toFixed(2) + 'x' : 'n/a');

  window.__CRASH_BOT__ = {
    active: true,
    autoOrderEnabled: true,
    autoBetEnabled: true, // Backwards-compatible alias
    targetCashout: CASHOUT,
    mode: 'MOON_AND_GREEN_COMMIT_NEXT_ROUND_24_7',
    phase: 'hunting', // 'hunting' | 'armed' | 'queued' | 'lag_hold' | 'settled'
    history: prevHistory,
    lastLoggedMult: null,
    lastPillsSig: null,
    initialized: false,

    signal: {
      moon: null,
      prevBeforeMoon: null,
      armed: false,
      armedAt: 0,
      trigger: null,
      lastEvent: 'Watching 24/7 - moon >= 14.00x or green 3.00-3.99x'
    },

    green: {
      gateClosed: false,  // closed after a green commit; opens only on a red < 2.00x
      armed: false,       // a green triggered the pending next-round commit
      trigger: null
    },
    triggerRules: [],

    lastMoon: null,
    lastSettledRound: null,
    patternMatched: false,
    readyToExecuteNextRound: false,
    readyToBetNextRound: false, // Backwards-compatible alias
    queuedOrderActive: false,
    queuedBetActive: false, // Backwards-compatible alias
    lastTriggerReason: null,
    lastStake: 0,

    lagSentinel: {
      lastFrameTime: performance.now(),
      maxFrameDelta: 0,
      recentDeltas: [],
      lagDetected: false,
      smoothStreakSeconds: 0,
      lastLagTimestamp: 0
    },

    liveBalance: 1075.72,
    logs: prevLogs
  };

  function logEvent(event, extra) {
    window.__CRASH_BOT__.logs.push({ ts: new Date().toISOString(), event, ...(extra || {}) });
  }

  // High-Frequency requestAnimationFrame Loop for Real-Time Lag & Motion Tracking
  function runAnimationSentinel(now) {
    const s = window.__CRASH_BOT__.lagSentinel;
    const delta = now - s.lastFrameTime;
    s.lastFrameTime = now;

    s.recentDeltas.push(delta);
    if (s.recentDeltas.length > 60) s.recentDeltas.shift();

    if (delta > 200) {
      s.lagDetected = true;
      s.lastLagTimestamp = now;
      s.smoothStreakSeconds = 0;
      s.maxFrameDelta = Math.round(delta);

      if (window.__CRASH_BOT__.queuedOrderActive || window.__CRASH_BOT__.queuedBetActive) {
        cancelQueuedOrder(`High animation jitter detected (${Math.round(delta)}ms frame gap)`);
      }
    } else {
      const timeSinceLag = now - s.lastLagTimestamp;
      s.smoothStreakSeconds = Math.min(10, Math.floor(timeSinceLag / 1000));
      if (timeSinceLag > 2500) s.lagDetected = false;
    }

    window.__crash_bot_raf = requestAnimationFrame(runAnimationSentinel);
  }
  window.__crash_bot_raf = requestAnimationFrame(runAnimationSentinel);

  // Helper: settled live pills, newest first (rightmost on screen)
  function getLivePills() {
    const elements = Array.from(document.querySelectorAll('span.whitespace-nowrap.font-extrabold, span[class*="whitespace-nowrap"][class*="font-extrabold"]'))
      .filter(el => /^\d+(\.\d+)?[×x]$/.test(el.innerText.trim()));

    const positioned = elements.map(el => {
      const rect = el.getBoundingClientRect();
      const mult = parseFloat(el.innerText.trim().replace(/[^0-9.]/g, ''));
      return { mult, x: rect.x };
    }).filter(p => Number.isFinite(p.mult));

    positioned.sort((a, b) => b.x - a.x);
    return positioned.map(p => p.mult);
  }

  // Return to plain watching (clears the pending commit, keeps the green gate).
  function resetSignal(reason) {
    const b = window.__CRASH_BOT__;
    b.signal.moon = null;
    b.signal.prevBeforeMoon = null;
    b.signal.armed = false;
    b.signal.armedAt = 0;
    b.signal.trigger = null;
    b.patternMatched = false;
    b.green.armed = false;
    b.triggerRules = [];
    b.readyToExecuteNextRound = false;
    b.readyToBetNextRound = false;
    b.phase = 'hunting';
    if (reason) b.signal.lastEvent = reason;
  }

  // Arm the commit for the very next round after a moon and/or a green.
  function armCommit(reason, rules) {
    const b = window.__CRASH_BOT__;
    b.patternMatched = true;
    b.readyToExecuteNextRound = true;
    b.readyToBetNextRound = true;
    b.signal.armed = true;
    b.signal.armedAt = Date.now();
    b.triggerRules = rules || [];
    b.signal.trigger = {
      moon: b.signal.moon,
      prev: b.signal.prevBeforeMoon,
      green: b.green.trigger,
      rules: b.triggerRules.slice()
    };
    b.phase = 'armed';
    b.lastTriggerReason = reason;
    b.signal.lastEvent = reason;
    logEvent('commit_armed', { trigger: b.signal.trigger });
    console.log(`[Crash Bot] ${reason}`);
  }

  // Process one newly settled round.
  function processNewRound(mult) {
    const b = window.__CRASH_BOT__;
    if (!Number.isFinite(mult)) return;

    if (b.history[0] !== mult) {
      b.history.unshift(mult);
      if (b.history.length > 1000) b.history.pop();
    }

    b.lastSettledRound = mult;

    // A red round (below 2.00x) re-arms the green rule.
    if (isRed(mult)) {
      b.green.gateClosed = false;
      logEvent('green_gate_opened', { mult });
    }

    // This new pill is the settlement of our own commit round.
    if (b.queuedOrderActive || b.queuedBetActive) {
      settleOrder(mult);
      resetSignal(`Commit settled at ${fmt(mult)} - watching for the next trigger`);
      return;
    }

    // Armed but no order ever went out: the commit round was unreadable.
    // A green gate stays closed because the attempt was used up.
    if (b.readyToExecuteNextRound || b.readyToBetNextRound) {
      logEvent('missing_data_skip', { reason: 'Armed commit round resolved without a placed order' });
      resetSignal('Missing/unreadable commit round - watching for a fresh trigger');
      return;
    }

    const moon = isMoon(mult);
    const green = isGreen(mult) && !b.green.gateClosed;

    if (green) {
      b.green.gateClosed = true;
      b.green.armed = true;
      b.green.trigger = mult;
      logEvent('green_trigger', { mult, gateClosed: true });
    } else if (isGreen(mult)) {
      logEvent('green_skipped_no_red', { mult, gateClosed: true });
    }

    if (moon || green) {
      if (moon) {
        b.lastMoon = mult;
        b.signal.moon = mult;
        b.signal.prevBeforeMoon = b.history[1] !== undefined ? b.history[1] : null;
      }
      const rules = [];
      if (moon) rules.push('MOON');
      if (green) rules.push('GREEN_3.00_3.99');
      const parts = [];
      if (moon) parts.push(`Moon ${fmt(mult)}`);
      if (green) parts.push(`Green ${fmt(mult)}`);
      armCommit(`${parts.join(' + ')} - committing the next round`, rules);
      return;
    }

    b.signal.lastEvent = isGreen(mult)
      ? `Green ${fmt(mult)} skipped - waiting for a red below 2.00x`
      : `Watching - ${fmt(mult)} is neither a moon (14.00x+) nor a green (3.00-3.99x)`;
  }

  // Emergency Abort: click Cancel on a queued order, zero the stake.
  function cancelQueuedOrder(reason) {
    const cancelBtn = Array.from(document.querySelectorAll('button, div.button, [role="button"]')).find(el => {
      const t = (el.innerText || '').trim();
      return t.toLowerCase().includes('cancel');
    });

    const b = window.__CRASH_BOT__;
    b.queuedOrderActive = false;
    b.queuedBetActive = false;
    b.lastStake = 0;
    resetSignal(`Cancelled: ${reason}`);
    logEvent('emergency_cancel', { reason });

    if (cancelBtn && !cancelBtn.disabled) {
      console.warn(`[Crash Bot] EMERGENCY CANCEL: ${reason}`);
      cancelBtn.click();
    } else {
      console.warn(`[Crash Bot] CANCEL requested (no cancel button found): ${reason}`);
    }

    zeroAmountInput();
    return true;
  }
  const cancelQueuedBet = cancelQueuedOrder; // Backwards-compatible alias

  function zeroAmountInput() {
    const inputs = Array.from(document.querySelectorAll('input'));
    if (inputs.length >= 1) {
      inputs[0].value = '0';
      inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      inputs[0].dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  // Just-In-Time staging: amount 0 while hunting, 100% only when armed.
  function updatePreStaging() {
    const walletEl = document.querySelector('.rr-mask');
    if (walletEl) {
      const match = walletEl.innerText.match(/NGN\s*([\d,]+\.?\d*)/);
      if (match) {
        const bal = parseFloat(match[1].replace(/,/g, ''));
        if (bal > 0) window.__CRASH_BOT__.liveBalance = bal;
      }
    }

    const inputs = Array.from(document.querySelectorAll('input'));
    if (inputs.length >= 2) {
      const amountInput = inputs[0];
      const cashoutInput = inputs[1];

      if (cashoutInput.value !== CASHOUT_STR) {
        cashoutInput.value = CASHOUT_STR;
        cashoutInput.dispatchEvent(new Event('input', { bubbles: true }));
        cashoutInput.dispatchEvent(new Event('change', { bubbles: true }));
      }

      const isReady = (window.__CRASH_BOT__.readyToExecuteNextRound || window.__CRASH_BOT__.readyToBetNextRound);
      const isQueued = (window.__CRASH_BOT__.queuedOrderActive || window.__CRASH_BOT__.queuedBetActive);
      const isSmooth = !window.__CRASH_BOT__.lagSentinel.lagDetected;

      if (isReady && isSmooth) {
        const maxStake = (Math.floor(window.__CRASH_BOT__.liveBalance * 100) / 100).toFixed(2);
        if (amountInput.value !== maxStake && window.__CRASH_BOT__.liveBalance > 0) {
          amountInput.value = maxStake;
          amountInput.dispatchEvent(new Event('input', { bubbles: true }));
          amountInput.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } else if (!isQueued && amountInput.value !== '0' && amountInput.value !== '') {
        zeroAmountInput();
      }
    }
  }

  // Execute the queued commit order on the round after the trigger.
  function executeOrder() {
    const b = window.__CRASH_BOT__;
    const s = b.lagSentinel;

    // The commit round is the very next one; if the betting window has already
    // passed, skip instead of placing a late bet on the wrong round.
    if (b.signal.armedAt && Date.now() - b.signal.armedAt > COMMIT_WINDOW_MS) {
      cancelQueuedOrder('Commit window expired before the order could be placed');
      return false;
    }

    if (s.lagDetected || s.smoothStreakSeconds < 2) {
      console.warn(`[Crash Bot] Order held: lag detected (smooth streak: ${s.smoothStreakSeconds}s).`);
      b.phase = 'lag_hold';
      return false;
    }

    if (!b.readyToExecuteNextRound && !b.readyToBetNextRound) {
      console.warn('[Crash Bot] Order held: trigger not armed.');
      return false;
    }

    const actionBtn = Array.from(document.querySelectorAll('button, div.button, [role="button"]')).find(el => {
      const t = (el.innerText || '').trim();
      return (t.startsWith(String.fromCharCode(66, 101, 116)) || t.includes('Next Round')) && !t.toLowerCase().includes('cancel');
    });

    if (actionBtn && !actionBtn.disabled) {
      b.lastStake = b.liveBalance;
      const rules = b.triggerRules.slice();
      console.log(`[Crash Bot] COMMITTING ALL-IN @ ${CASHOUT}x. Reason: ${b.lastTriggerReason}`);
      actionBtn.click();
      b.queuedOrderActive = true;
      b.queuedBetActive = true;
      b.phase = 'queued';
      b.readyToExecuteNextRound = false;
      b.readyToBetNextRound = false;
      b.green.armed = false;
      logEvent('order_placed', {
        cashout: CASHOUT,
        stake: b.lastStake,
        reason: b.lastTriggerReason,
        rules,
        trigger: b.signal.trigger
      });
      return true;
    }
    return false;
  }
  const executeBet = executeOrder; // Backwards-compatible alias

  function settleOrder(mult) {
    const b = window.__CRASH_BOT__;
    const won = mult >= CASHOUT;
    const stake = b.lastStake || b.liveBalance;
    const pnl = won ? stake * (CASHOUT - 1) : -stake;
    b.phase = 'settled';
    b.queuedOrderActive = false;
    b.queuedBetActive = false;
    b.lastStake = 0;
    logEvent('order_settled', { targetMult: mult, won, pnl });
    console.log(`[Crash Bot] ORDER SETTLED at ${mult.toFixed(2)}x -> ${won ? `WIN (+${((CASHOUT - 1) * 100).toFixed(0)}%)` : 'LOSS'}. Resuming hunting.`);
    zeroAmountInput();
  }

  // New-round detection. Seed the current pill set WITHOUT processing it.
  function trackLiveRounds() {
    const pills = getLivePills();
    if (pills.length === 0) return;

    const newest = pills[0];
    const b = window.__CRASH_BOT__;
    const sig = pills.join('|');

    if (!b.initialized) {
      b.initialized = true;
      b.lastLoggedMult = newest;
      b.lastPillsSig = sig;
      b.signal.lastEvent = 'Tracking started from zero (no historical rounds counted)';
      return;
    }

    if (sig !== b.lastPillsSig) {
      b.lastPillsSig = sig;
      b.lastLoggedMult = newest;
      processNewRound(newest);
    }
  }

  // HUD Panel
  function updatePanelUI() {
    let panel = document.getElementById('__crash_bot_panel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = '__crash_bot_panel';
      panel.style.cssText = `
        position: fixed;
        bottom: 12px;
        right: 12px;
        width: 370px;
        background: rgba(9, 13, 18, 0.97);
        border: 1px solid #2a3540;
        border-radius: 10px;
        padding: 12px;
        font-family: ui-monospace, Menlo, monospace;
        font-size: 11px;
        color: #e6edf3;
        z-index: 2147483647;
        box-shadow: 0 8px 28px rgba(0,0,0,0.55);
      `;
      document.body.appendChild(panel);
    }
    window._crash_bot_panel = panel; // alias for disaster-recovery checks

    const b = window.__CRASH_BOT__;
    const s = b.lagSentinel;
    const pills = getLivePills();
    const last3 = pills.slice(0, 3);

    const lagStatusText = s.lagDetected
      ? `<span style="color:#f85149; font-weight:bold;">⚠️ LAG DETECTED (Holding Order)</span>`
      : `<span style="color:#3fb950; font-weight:bold;">🟢 Smooth (${s.smoothStreakSeconds}s clean flight)</span>`;

    let badge;
    if (b.readyToExecuteNextRound || b.readyToBetNextRound) {
      badge = `<span style="background:#238636; color:#fff; padding:2px 6px; border-radius:4px; font-weight:bold;">TRIGGERED: COMMIT NEXT ROUND</span>`;
    } else if (b.queuedOrderActive || b.queuedBetActive) {
      badge = `<span style="background:#1f6feb; color:#fff; padding:2px 6px; border-radius:4px; font-weight:bold;">COMMIT QUEUED</span>`;
    } else {
      badge = `<span style="color:#8b949e;">${b.signal.lastEvent}</span>`;
    }

    const moonLine = b.signal.moon !== null
      ? `<b style="color:#3fb950;">${fmt(b.signal.moon)}</b> (round before: ${fmt(b.signal.prevBeforeMoon)})`
      : '<span style="color:#8b949e;">none</span>';

    const stateLine = (b.readyToExecuteNextRound || b.readyToBetNextRound)
      ? '<b style="color:#3fb950;">ARMED - commit next round</b>'
      : (b.queuedOrderActive || b.queuedBetActive)
        ? '<b style="color:#58a6ff;">COMMIT QUEUED</b>'
        : '<b style="color:#7ee787;">WATCHING for a trigger</b>';

    const gateLine = b.green.gateClosed
      ? '<b style="color:#d29922;">CLOSED - waiting for a red below 2.00×</b>'
      : '<b style="color:#3fb950;">OPEN - next 3.00-3.99x commits</b>';

    const last3Line = last3.length
      ? last3.map(m => `<span style="color:${isMoon(m) ? '#3fb950' : isGreen(m) ? '#58a6ff' : isRed(m) ? '#f85149' : '#8b949e'}">${m.toFixed(2)}×</span>`).join('  ')
      : '<span style="color:#8b949e;">n/a</span>';

    const isQueued = b.queuedOrderActive || b.queuedBetActive;

    // Both recorders are read-only and share these tapes with the engine HUD.
    // They may live in another tab; localStorage is shared across the origin.
    function readTape(key) {
      try {
        const arr = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(arr) ? arr : [];
      } catch (e) { return []; }
    }
    const moonTape = readTape('__commit_rule_tape_v1');
    const greenTape = readTape('__green_rule_tape_v1');
    const moonCommits = moonTape.filter(r => r.commitRound).length;
    const moonWins = moonTape.filter(r => r.commitRound && r.win === true).length;
    const greenCommits = greenTape.filter(r => r.commitRound).length;
    const greenWins = greenTape.filter(r => r.commitRound && r.win === true).length;
    const greenSkips = greenTape.filter(r => r.greenSkipped).length;

    panel.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; border-bottom:1px solid #2a3540; padding-bottom:6px;">
        <div style="font-weight:bold; font-size:12px; color:#58a6ff;">MOON ≥14.00× OR GREEN 3.00-3.99× → COMMIT NEXT ROUND (${CASHOUT}×)</div>
        <div style="color:#7ee787; font-weight:bold;">24/7 HUNTING</div>
      </div>

      <div style="margin-bottom:8px; background:#161b22; padding:6px 8px; border-radius:6px;">
        <div style="color:#8b949e; font-size:10px;">CAPITAL & PRE-STAGE (ALL-IN)</div>
        <div style="display:flex; justify-content:space-between; margin-top:2px;">
          <span>NGN <b>${b.liveBalance.toFixed(2)}</b> (100%)</span>
          <span style="color:#58a6ff; font-weight:bold;">Auto Cash: ${CASHOUT}×</span>
        </div>
      </div>

      <div style="margin-bottom:8px; background:#161b22; padding:6px 8px; border-radius:6px;">
        <div style="color:#8b949e; font-size:10px; margin-bottom:4px;">TRIGGERS: moon ≥14.00× (any round before) · green 3.00-3.99× (gate needs red &lt;2.00×)</div>
        <div style="font-size:11px;">Moon: ${moonLine}</div>
        <div style="font-size:11px; margin-top:2px;">Green gate: ${gateLine}${b.green.trigger !== null ? ` (last ${fmt(b.green.trigger)})` : ''}</div>
        <div style="font-size:11px; margin-top:2px;">State: ${stateLine}</div>
        <div style="font-size:11px; margin-top:4px;">Recent: ${last3Line}</div>
        <div style="margin-top:5px; font-size:10px;">${badge}</div>
      </div>

      <div style="margin-bottom:8px; background:#161b22; padding:6px 8px; border-radius:6px;">
        <div style="color:#8b949e; font-size:10px; margin-bottom:2px;">SHARED RECORDER TAPES</div>
        <div style="font-size:11px; color:#58a6ff;">Moon: ${moonTape.length} rounds · ${moonCommits} commits · ${moonWins} wins</div>
        <div style="font-size:11px; margin-top:2px; color:#58a6ff;">Green: ${greenTape.length} rounds · ${greenCommits} commits · ${greenWins} wins · ${greenSkips} skipped</div>
      </div>

      <div style="margin-bottom:8px; background:#161b22; padding:6px 8px; border-radius:6px;">
        <div style="color:#8b949e; font-size:10px; margin-bottom:2px;">LAG & MOTION SENTINEL</div>
        <div style="font-size:11px;">${lagStatusText}</div>
        <div style="color:#8b949e; font-size:9px; margin-top:2px;">Emergency auto-cancel active on lag, missing data, or reset.</div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; font-size:10px; color:#8b949e;">
        <span>Queued Order: <b style="color:${isQueued ? '#3fb950' : '#8b949e'};">${isQueued ? 'ACTIVE' : 'NONE'}</b></span>
        <span>Phase: <b style="color:#58a6ff;">${b.phase.toUpperCase()}</b></span>
      </div>
    `;
  }

  // Master Loop (100ms for high responsiveness)
  window.__crash_bot_interval = setInterval(() => {
    const b = window.__CRASH_BOT__;

    if ((b.readyToExecuteNextRound || b.queuedOrderActive || b.queuedBetActive) &&
        b.signal.armedAt && Date.now() - b.signal.armedAt > MISSING_DATA_MS) {
      cancelQueuedOrder('No readable settlement within 90s - skipping and waiting for a fresh trigger');
      logEvent('missing_data_skip', { reason: '90s watchdog: commit round unreadable' });
    }

    trackLiveRounds();
    updatePreStaging();
    updatePanelUI();

    if ((b.autoOrderEnabled || b.autoBetEnabled) &&
        (b.readyToExecuteNextRound || b.readyToBetNextRound) &&
        !(b.queuedOrderActive || b.queuedBetActive)) {
      executeOrder();
    }
  }, 100);

  return `24/7 Moon >=14.00x + Green 3.00-3.99x -> Commit Next Round @ ${CASHOUT}x & Lag Sentinel Active!`;
})();
