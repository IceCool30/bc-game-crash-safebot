// BC.Game Crash Autonomous Engine: CONTINUOUS 3-RED -> COMMIT THE 3RD ROUND AFTER
// Implements:
// 1. Red-Run Trigger (single signal, no moon tracking):
//    - RED is any settled round below 2.00x; GREEN is 2.00x or above.
//    - A run of 3 consecutive reds is the trigger (runs may be longer).
//    - The commit round is the 3RD settled round after that 3rd red:
//      the two intervening rounds are observed but never bet, and the order
//      is placed during the countdown that opens the commit round.
//    - One trigger per red run; a green resets the counter.
//    - Startup: watching ALWAYS begins from zero; pre-existing pills ignored.
// 2. Continuous (24/7) Hunting Cadence:
//    - No hourly cap: after a commit settles the bot keeps watching and can
//      commit again on the next trigger's commit round, any time of day.
// 3. Execution Parameters:
//    - Auto Cash Out: Hardcoded 1.02x
//    - Stake: 100% All-In available balance (Just-In-Time allocation)
// 4. Pre-Flight Lag & Motion Sentinel:
//    - Real-time animation frame tracking via requestAnimationFrame
//    - Detects visual jitter / dropped frames / canvas freeze (dt > 200ms)
//    - Requires clean flight before allowing execution
// 5. Emergency Queued Order Cancellation:
//    - Actively checks during the countdown window
//    - Immediately clicks "Cancel" on lag spike, missing data, or reset, and
//      resets stake to 0 for absolute safety
//    - A commit that cannot be placed within 8s of arming is cancelled rather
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

  const CASHOUT = 1.02;
  const CASHOUT_STR = CASHOUT.toFixed(2);
  const RED_MAX = 2.00;
  const RED_RUN_MIN = 3;
  const COMMIT_OFFSET = 3;              // commit on the 3rd round after the 3rd red
  const INTERVENING = COMMIT_OFFSET - 1; // rounds observed between trigger and commit
  const MISSING_DATA_MS = 90000;
  const COMMIT_WINDOW_MS = 8000;

  const isRed = (m) => m < RED_MAX;
  const isGreen = (m) => m >= RED_MAX;
  const fmt = (m) => (Number.isFinite(m) ? m.toFixed(2) + 'x' : 'n/a');

  window.__CRASH_BOT__ = {
    active: true,
    autoOrderEnabled: true,
    autoBetEnabled: true, // Backwards-compatible alias
    targetCashout: CASHOUT,
    mode: 'CONTINUOUS_3RED_COMMIT_3RD',
    phase: 'hunting', // 'hunting' | 'armed' | 'queued' | 'lag_hold' | 'settled'
    history: prevHistory,
    lastLoggedMult: null,
    lastPillsSig: null,
    initialized: false,

    signal: {
      armed: false,
      armedAt: 0,
      trigger: null,
      lastEvent: 'Watching from zero - waiting for 3 consecutive reds (<2.00x)'
    },

    redRun: {
      length: 0,
      countdown: null,      // rounds left before the commit round, null when idle
      triggers: 0,          // 3-red runs detected
      lastTriggerMult: null,
      lastTriggerAt: null
    },

    lastSettledRound: null,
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

  // Return to plain hunting (clears any pending commit).
  function resetSignal(reason) {
    const b = window.__CRASH_BOT__;
    b.signal.armed = false;
    b.signal.armedAt = 0;
    b.redRun.length = 0;
    b.redRun.countdown = null;
    b.readyToExecuteNextRound = false;
    b.readyToBetNextRound = false;
    b.phase = 'hunting';
    if (reason) b.signal.lastEvent = reason;
  }

  // Arm the commit for the upcoming round.
  function armCommit(reason) {
    const b = window.__CRASH_BOT__;
    b.readyToExecuteNextRound = true;
    b.readyToBetNextRound = true;
    b.signal.armed = true;
    b.signal.armedAt = Date.now();
    b.signal.trigger = {
      triggerMult: b.redRun.lastTriggerMult,
      triggerAt: b.redRun.lastTriggerAt,
      commitOffset: COMMIT_OFFSET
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

    // This new pill is the settlement of our own commit round.
    if (b.queuedOrderActive || b.queuedBetActive) {
      settleOrder(mult);
      resetSignal(`Commit settled at ${fmt(mult)} - watching for the next trigger`);
      return;
    }

    // Armed but no order ever went out: the commit round was unreadable.
    if (b.readyToExecuteNextRound || b.readyToBetNextRound) {
      logEvent('missing_data_skip', { reason: 'Armed commit round resolved without a placed order' });
      resetSignal('Missing/unreadable commit round - watching for a fresh 3-red run');
      return;
    }

    // Countdown: each settled round after the trigger advances the commit clock.
    const r = b.redRun;
    if (r.countdown !== null) {
      r.countdown -= 1;
      if (r.countdown <= 0) {
        r.countdown = null;
        armCommit(`3 reds -> commit round reached (${COMMIT_OFFSET} rounds after the 3rd red)`);
        return;
      }
      b.signal.lastEvent = `3-red trigger active - commit in ${r.countdown} round${r.countdown === 1 ? '' : 's'}`;
    }

    // Red-run accounting (a green ends the run; runs longer than 3 still count once).
    if (isRed(mult)) {
      r.length += 1;
      if (r.length === RED_RUN_MIN && r.countdown === null) {
        r.countdown = INTERVENING;
        r.triggers += 1;
        r.lastTriggerMult = mult;
        r.lastTriggerAt = Date.now();
        logEvent('three_red_trigger', { mult, commitInRounds: COMMIT_OFFSET });
        b.signal.lastEvent = `3 consecutive reds (${fmt(mult)}) - commit in ${COMMIT_OFFSET} rounds`;
        console.log(`[Crash Bot] 3 REDS detected at ${fmt(mult)} - commit in ${COMMIT_OFFSET} rounds`);
      }
    } else {
      r.length = 0;
      b.signal.lastEvent = `Watching - ${fmt(mult)} is green, red run reset`;
    }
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

  // Execute the armed commit order.
  function executeOrder() {
    const b = window.__CRASH_BOT__;
    const s = b.lagSentinel;

    // The commit round is fixed; if its betting window has already passed, skip
    // instead of placing a late bet on the wrong round.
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
      console.log(`[Crash Bot] COMMITTING ALL-IN @ ${CASHOUT}x. Reason: ${b.lastTriggerReason}`);
      actionBtn.click();
      b.queuedOrderActive = true;
      b.queuedBetActive = true;
      b.phase = 'queued';
      b.readyToExecuteNextRound = false;
      b.readyToBetNextRound = false;
      logEvent('order_placed', {
        cashout: CASHOUT,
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
    const won = mult >= CASHOUT;
    const stake = b.lastStake || b.liveBalance;
    const pnl = won ? stake * (CASHOUT - 1) : -stake;
    b.phase = 'settled';
    b.queuedOrderActive = false;
    b.queuedBetActive = false;
    b.lastStake = 0;
    logEvent('order_settled', { targetMult: mult, won, pnl });
    console.log(`[Crash Bot] ORDER SETTLED at ${mult.toFixed(2)}x -> ${won ? `WIN (+${((CASHOUT - 1) * 100).toFixed(0)}%)` : 'LOSS'}. Commit settled; resuming watch.`);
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
    const last5 = pills.slice(0, 5);
    const r = b.redRun;

    const lagStatusText = s.lagDetected
      ? `<span style="color:#f85149; font-weight:bold;">WARN LAG DETECTED (Holding Order)</span>`
      : `<span style="color:#3fb950; font-weight:bold;">OK Smooth (${s.smoothStreakSeconds}s clean flight)</span>`;

    let badge;
    if (b.readyToExecuteNextRound || b.readyToBetNextRound) {
      badge = `<span style="background:#238636; color:#fff; padding:2px 6px; border-radius:4px; font-weight:bold;">ARMED: COMMIT THIS ROUND</span>`;
    } else if (b.queuedOrderActive || b.queuedBetActive) {
      badge = `<span style="background:#1f6feb; color:#fff; padding:2px 6px; border-radius:4px; font-weight:bold;">COMMIT QUEUED</span>`;
    } else {
      badge = `<span style="color:#8b949e;">${b.signal.lastEvent}</span>`;
    }

    const runDots = Array.from({ length: 3 }, (_, i) =>
      `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:3px;background:${i < Math.min(3, r.length) ? '#f85149' : '#2a3540'};"></span>`
    ).join('');

    const countdownLine = r.countdown !== null
      ? `<b style="color:#d29922;">commit in ${r.countdown} round${r.countdown === 1 ? '' : 's'}</b>`
      : (b.readyToExecuteNextRound ? '<b style="color:#3fb950;">commit this round</b>' : '<span style="color:#8b949e;">no active countdown</span>');

    const recentLine = last5.length
      ? last5.map(m => `<span style="color:${isRed(m) ? '#f85149' : '#3fb950'}">${m.toFixed(2)}x</span>`).join('  ')
      : '<span style="color:#8b949e;">n/a</span>';

    const isQueued = b.queuedOrderActive || b.queuedBetActive;

    panel.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; border-bottom:1px solid #2a3540; padding-bottom:6px;">
        <div style="font-weight:bold; font-size:12px; color:#58a6ff;">3 REDS -> COMMIT 3RD ROUND AFTER (${CASHOUT}x)</div>
        <div style="color:#7ee787; font-weight:bold;">24/7 HUNTING</div>
      </div>

      <div style="margin-bottom:8px; background:#161b22; padding:6px 8px; border-radius:6px;">
        <div style="color:#8b949e; font-size:10px; margin-bottom:3px;">RED RUN (trigger at 3 in a row)</div>
        <div style="display:flex; align-items:center; justify-content:space-between;">
          <span>${runDots} <b>${r.length}</b>/3 red</span>
          <span>${countdownLine}</span>
        </div>
        <div style="font-size:11px; margin-top:4px;">Recent: ${recentLine}</div>
        <div style="margin-top:5px; font-size:10px;">${badge}</div>
      </div>

      <div style="margin-bottom:8px; background:#161b22; padding:6px 8px; border-radius:6px;">
        <div style="color:#8b949e; font-size:10px;">CAPITAL & PRE-STAGE (ALL-IN)</div>
        <div style="display:flex; justify-content:space-between; margin-top:2px;">
          <span>NGN <b>${b.liveBalance.toFixed(2)}</b> (100%)</span>
          <span style="color:#58a6ff; font-weight:bold;">Auto Cash: ${CASHOUT}x</span>
        </div>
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

  return `CONTINUOUS 3-RED -> COMMIT 3RD ROUND AFTER @ ${CASHOUT}x, 24/7 HUNTING & Lag Sentinel Active!`;
})();
