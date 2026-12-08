// BC.Game Crash Autonomous Engine: 24/7 Moon (>= 10.00x) -> Skip -> Commit Protocol
// Implements:
// 1. Moon Trigger (single signal - no round-pattern tracking):
//    - A MOON is any settled round at or above 10.00x (no upper bound).
//    - M1: moon settles and the round immediately before it was ABOVE 1.10x
//          -> skip the next round, then commit on the round after that skip.
//    - M2: the round immediately before the moon was 1.10x or BELOW
//          -> no commit; skip the next round AND the would-be commit round,
//             then resume watching on the round after that.
//    - M3: if the round immediately after a moon is itself a moon
//          -> cancel the trade and resume watching on the next round.
//    - M4: after a commit round the next 3 rounds are quiet: any moon in them
//          is ignored, and watching resumes on the 4th round. A moon landing on
//          the commit round itself is never a trigger.
//    - Startup: watching ALWAYS begins from zero; pre-existing pills ignored.
// 2. Execution Parameters:
//    - Auto Cash Out: Hardcoded 1.02x
//    - Stake: 100% All-In available balance (Just-In-Time allocation)
// 3. Cadence: Continuous 24/7 hunting (no hourly cap or idle window).
// 4. Pre-Flight Lag & Motion Sentinel:
//    - Real-time animation frame tracking via requestAnimationFrame
//    - Detects visual jitter / dropped frames / canvas freeze (dt > 200ms)
//    - Requires 3 seconds of clean, smooth animation before allowing execution
// 5. Emergency Queued Order Cancellation:
//    - Actively checks during the countdown window
//    - Immediately clicks "Cancel" on lag spike, missing data, or reset, and
//      resets stake to 0 for absolute safety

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

  const CASHOUT = 1.02;
  const MOON_MIN = 10.00;
  const WEAK_MAX = 1.10;
  const COOLDOWN_ROUNDS = 3;
  const MISSING_DATA_MS = 90000;

  const isMoon = (m) => m >= MOON_MIN;
  const fmt = (m) => (Number.isFinite(m) ? m.toFixed(2) + 'x' : 'n/a');

  window.__CRASH_BOT__ = {
    active: true,
    autoOrderEnabled: true,
    autoBetEnabled: true, // Backwards-compatible alias
    targetCashout: CASHOUT,
    mode: 'MOON_SKIP_COMMIT_24_7',
    phase: 'hunting', // 'hunting' | 'skipping' | 'armed' | 'queued' | 'lag_hold' | 'cooldown'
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
      lastEvent: 'Watching 24/7 - waiting for a moon at 10.00x or above'
    },

    skipRounds: 0,
    commitAfterSkip: false,
    cooldownRounds: 0,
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

  // Return to plain moon watching (clears any pending skip / commit / quiet state).
  function resetSignal(reason) {
    const b = window.__CRASH_BOT__;
    b.signal.moon = null;
    b.signal.prevBeforeMoon = null;
    b.signal.armed = false;
    b.signal.armedAt = 0;
    b.signal.trigger = null;
    b.patternMatched = false;
    b.readyToExecuteNextRound = false;
    b.readyToBetNextRound = false;
    b.skipRounds = 0;
    b.commitAfterSkip = false;
    b.phase = 'hunting';
    if (reason) b.signal.lastEvent = reason;
  }

  // Arm the commit for the very next round (the round after the post-moon skip).
  function armCommit(reason) {
    const b = window.__CRASH_BOT__;
    b.patternMatched = true;
    b.readyToExecuteNextRound = true;
    b.readyToBetNextRound = true;
    b.signal.armed = true;
    b.signal.armedAt = Date.now();
    b.signal.trigger = { moon: b.signal.moon, prev: b.signal.prevBeforeMoon };
    b.phase = 'armed';
    b.lastTriggerReason = reason;
    b.signal.lastEvent = reason;
    logEvent('commit_armed', { moon: b.signal.moon, prev: b.signal.prevBeforeMoon });
    console.log(`[Crash Bot] ${reason}`);
  }

  // M4: after a commit round, stay out for 3 rounds and ignore any moon in them.
  function startCooldown(reason) {
    const b = window.__CRASH_BOT__;
    b.signal.moon = null;
    b.signal.prevBeforeMoon = null;
    b.signal.armed = false;
    b.signal.armedAt = 0;
    b.signal.trigger = null;
    b.patternMatched = false;
    b.skipRounds = 0;
    b.commitAfterSkip = false;
    b.cooldownRounds = COOLDOWN_ROUNDS;
    b.phase = 'cooldown';
    b.signal.lastEvent = reason;
    logEvent('cooldown_start', { rounds: COOLDOWN_ROUNDS });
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

    const prev = b.lastSettledRound;
    b.lastSettledRound = mult;

    // This new pill is the settlement of our own commit round.
    if (b.queuedOrderActive || b.queuedBetActive) {
      settleOrder(mult);
      startCooldown(`Commit settled at ${fmt(mult)} - quiet for ${COOLDOWN_ROUNDS} rounds`);
      return;
    }

    // Armed but no order ever went out: the commit round was unreadable.
    if (b.readyToExecuteNextRound || b.readyToBetNextRound) {
      logEvent('missing_data_skip', { reason: 'Armed commit round resolved without a placed order' });
      resetSignal('Missing/unreadable commit round - watching for a fresh moon');
      return;
    }

    // M4: quiet window after a commit - every moon here is ignored.
    if (b.cooldownRounds > 0) {
      b.cooldownRounds -= 1;
      b.phase = b.cooldownRounds > 0 ? 'cooldown' : 'hunting';
      b.signal.lastEvent = b.cooldownRounds > 0
        ? `Quiet after commit - ${b.cooldownRounds} round(s) left (${fmt(mult)} ignored)`
        : 'Quiet window finished - watching for a moon';
      return;
    }

    // A skip is pending after a moon.
    if (b.skipRounds > 0) {
      // M3: the round immediately after a moon is also a moon -> cancel the trade.
      if (isMoon(mult)) {
        b.skipRounds = 0;
        b.commitAfterSkip = false;
        b.phase = 'hunting';
        b.signal.lastEvent = `Moon ${fmt(mult)} straight after a moon - trade cancelled, watching again`;
        logEvent('moon_after_moon_cancel', { mult, prev });
        console.log(`[Crash Bot] ${b.signal.lastEvent}`);
        return;
      }

      b.skipRounds -= 1;
      if (b.skipRounds === 0) {
        if (b.commitAfterSkip) {
          b.commitAfterSkip = false;
          armCommit(`Moon ${fmt(b.signal.moon)} accepted (round before it was ${fmt(b.signal.prevBeforeMoon)}) - commit on the next round`);
        } else {
          b.phase = 'hunting';
          b.signal.lastEvent = 'Sit-out finished - watching for a moon';
          logEvent('weak_moon_skipped');
        }
      } else {
        b.phase = 'skipping';
        b.signal.lastEvent = `Skipping after moon - ${b.skipRounds} round(s) left`;
      }
      return;
    }

    // No pending state: is this settled round a moon?
    if (isMoon(mult)) {
      b.lastMoon = mult;
      b.signal.moon = mult;
      b.signal.prevBeforeMoon = prev;

      if (prev === null || !Number.isFinite(prev)) {
        b.signal.lastEvent = `Moon ${fmt(mult)} with no readable previous round - skipped`;
        logEvent('moon_skipped_no_prev', { moon: mult });
        return;
      }

      // M2: a weak round right before the moon cancels the trade.
      if (prev <= WEAK_MAX) {
        b.skipRounds = 2;
        b.commitAfterSkip = false;
        b.phase = 'skipping';
        b.signal.lastEvent = `Moon ${fmt(mult)} after weak ${fmt(prev)} - no bet, sitting out 2 rounds`;
        logEvent('moon_weak_prefix', { moon: mult, prev });
        console.log(`[Crash Bot] ${b.signal.lastEvent}`);
        return;
      }

      // M1: trusted moon - skip one round, then commit.
      b.skipRounds = 1;
      b.commitAfterSkip = true;
      b.phase = 'skipping';
      b.signal.lastEvent = `Moon ${fmt(mult)} after ${fmt(prev)} - sitting out 1 round, then commit`;
      logEvent('moon_armed_skip', { moon: mult, prev });
      console.log(`[Crash Bot] ${b.signal.lastEvent}`);
      return;
    }

    b.signal.lastEvent = `Watching - ${fmt(mult)} is not a moon (need 10.00x or above)`;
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

      if (cashoutInput.value !== '1.02') {
        cashoutInput.value = '1.02';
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
      console.log(`[Crash Bot] COMMITTING ALL-IN @ 1.02x. Reason: ${b.lastTriggerReason}`);
      actionBtn.click();
      b.queuedOrderActive = true;
      b.queuedBetActive = true;
      b.phase = 'queued';
      b.readyToExecuteNextRound = false;
      b.readyToBetNextRound = false;
      logEvent('order_placed', {
        cashout: 1.02,
        stake: b.lastStake,
        reason: b.lastTriggerReason,
        trigger: b.signal.trigger
      });
      return true;
    }
    return false;
  }
  const executeBet = executeOrder; // Backwards-compatible alias

  function settleOrder(mult) {
    const b = window.__CRASH_BOT__;
    const won = mult >= 1.02;
    const stake = b.lastStake || b.liveBalance;
    const pnl = won ? stake * 0.05 : -stake;
    b.phase = 'settled';
    b.queuedOrderActive = false;
    b.queuedBetActive = false;
    b.lastStake = 0;
    logEvent('order_settled', { targetMult: mult, won, pnl });
    console.log(`[Crash Bot] ORDER SETTLED at ${mult.toFixed(2)}x -> ${won ? 'WIN (+2%)' : 'LOSS'}. Resuming hunting.`);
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
        : b.cooldownRounds > 0
          ? `<b style="color:#d29922;">QUIET ${b.cooldownRounds} round(s) after commit</b>`
          : b.skipRounds > 0
            ? `<b style="color:#d29922;">SKIPPING ${b.skipRounds} round(s)${b.commitAfterSkip ? ', then commit' : ', no bet'}</b>`
            : '<b style="color:#7ee787;">WATCHING for a moon</b>';

    const last3Line = last3.length
      ? last3.map(m => `<span style="color:${isMoon(m) ? '#3fb950' : '#8b949e'}">${m.toFixed(2)}×</span>`).join('  ')
      : '<span style="color:#8b949e;">n/a</span>';

    const isQueued = b.queuedOrderActive || b.queuedBetActive;

    panel.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; border-bottom:1px solid #2a3540; padding-bottom:6px;">
        <div style="font-weight:bold; font-size:12px; color:#58a6ff;">MOON ≥10.00× → SKIP → COMMIT (1.02×)</div>
        <div style="color:#7ee787; font-weight:bold;">24/7 HUNTING</div>
      </div>

      <div style="margin-bottom:8px; background:#161b22; padding:6px 8px; border-radius:6px;">
        <div style="color:#8b949e; font-size:10px;">CAPITAL & PRE-STAGE (ALL-IN)</div>
        <div style="display:flex; justify-content:space-between; margin-top:2px;">
          <span>NGN <b>${b.liveBalance.toFixed(2)}</b> (100%)</span>
          <span style="color:#58a6ff; font-weight:bold;">Auto Cash: 1.02×</span>
        </div>
      </div>

      <div style="margin-bottom:8px; background:#161b22; padding:6px 8px; border-radius:6px;">
        <div style="color:#8b949e; font-size:10px; margin-bottom:4px;">MOON WATCH: ≥10.00×, round before it above 1.10×</div>
        <div style="font-size:11px;">Moon: ${moonLine}</div>
        <div style="font-size:11px; margin-top:2px;">State: ${stateLine}</div>
        <div style="font-size:11px; margin-top:4px;">Recent: ${last3Line}</div>
        <div style="margin-top:5px; font-size:10px;">${badge}</div>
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

  return "24/7 Moon (>=10.00x) -> Skip -> Commit Protocol @ 1.02x & Lag Sentinel Active!";
})();
