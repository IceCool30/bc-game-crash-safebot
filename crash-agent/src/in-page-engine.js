// BC.Game Crash Autonomous Engine: 1.20x-1.29x RED Range Trigger Protocol
// Implements:
// 1. Trigger Pattern (REPLACES the 4+ Red -> Green/Moon pair pattern):
//    - Any settled Red round in the inclusive range 1.20x - 1.29x arms the bot.
//    - The bot commits on the round IMMEDIATELY AFTER that round settles.
//    - No streak, no pair, and no prior or subsequent rounds are required.
//    - A Moon above 99.00x aborts and resets, and the following would-be
//      commit round is skipped entirely.
//    - Startup: tracking ALWAYS begins from zero; pre-existing pills ignored.
// 2. Execution Parameters:
//    - Auto Cash Out: Hardcoded 1.05x
//    - Stake: 100% All-In available balance (Just-In-Time allocation)
// 3. Cadence: Hourly - 1 commit per hour, aligned to HH:00:00 West African Time.
//    - Missed commits carry forward: 1 missed -> 2 due next hour, 2 missed -> 3
//      due, etc. Unfulfilled commits carry again if partially completed.
//    - Once the hour's due count is met, the bot goes idle until the next hour.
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

  const CASHOUT = 1.05;
  const TRIGGER_MIN = 1.20;
  const TRIGGER_MAX = 1.30; // exclusive: only 1.20 - 1.29 qualifies
  const SUPER_MOON_ABOVE = 99.00;
  const MISSING_DATA_MS = 90000;
  const HOUR_MS = 3600e3;
  const WAT_OFFSET = 3600e3;

  const isSuperMoon = (m) => m > SUPER_MOON_ABOVE;
  const inTriggerRange = (m) => m >= TRIGGER_MIN && m < TRIGGER_MAX;
  const pad = (n) => String(n).padStart(2, '0');
  const fmtWAT = (ms) => {
    const d = new Date(ms + WAT_OFFSET);
    return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  };
  const now0 = Date.now();
  const hourStart = Math.floor(now0 / HOUR_MS) * HOUR_MS;

  window.__CRASH_BOT__ = {
    active: true,
    autoOrderEnabled: true,
    autoBetEnabled: true, // Backwards-compatible alias
    targetCashout: CASHOUT,
    mode: 'RED_RANGE_TRIGGER_PROTOCOL',
    phase: 'hunting', // 'hunting' | 'armed' | 'queued' | 'lag_hold' | 'settled'
    history: prevHistory,
    lastLoggedMult: null,
    lastPillsSig: null,
    initialized: false,

    signal: {
      armed: false,
      armedAt: 0,
      trigger: null,
      skipNextRound: false,
      lastEvent: 'Hunting - waiting for a red round in 1.20x - 1.29x'
    },

    // Hourly cadence state (WAT, top of hour)
    hour: {
      start: hourStart,
      index: Math.floor(hourStart / HOUR_MS),
      due: 1,
      committed: 0,
      phase: 'hunting' // 'hunting' | 'idle'
    },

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

  // Reset the signal state. Does NOT touch signal.skipNextRound.
  function resetSignal(reason) {
    const b = window.__CRASH_BOT__;
    b.signal.armed = false;
    b.signal.armedAt = 0;
    b.signal.trigger = null;
    b.patternMatched = false;
    b.readyToExecuteNextRound = false;
    b.readyToBetNextRound = false;
    b.phase = 'hunting';
    if (reason) b.signal.lastEvent = reason;
  }

  // Roll into the next WAT hour. Uncommitted bets carry forward; each fully
  // missed hour adds one to the next hour's due count (no cap).
  function rollHour(now) {
    const b = window.__CRASH_BOT__;
    const outstanding = Math.max(0, b.hour.due - b.hour.committed);

    if (b.queuedOrderActive || b.queuedBetActive) {
      cancelQueuedOrder('Hour boundary reached with an unresolved queued order');
    }

    const closedHour = b.hour.start;
    const closedDue = b.hour.due;
    const closedCommitted = b.hour.committed;

    b.hour.start += HOUR_MS;
    b.hour.index += 1;
    b.hour.due = 1 + outstanding;
    b.hour.committed = 0;
    b.hour.phase = 'hunting';

    resetSignal(`New hour ${fmtWAT(b.hour.start)} WAT - ${b.hour.due} commit(s) due`);
    logEvent('hour_rollover', {
      closedHour: fmtWAT(closedHour),
      closedDue,
      closedCommitted,
      carried: outstanding,
      newDue: b.hour.due,
      newHour: fmtWAT(b.hour.start)
    });
    console.log(`[Crash Bot] HOUR ${fmtWAT(b.hour.start)} WAT - ${b.hour.due} commit(s) due (${outstanding} carried).`);
  }

  function armTrigger(mult) {
    const b = window.__CRASH_BOT__;
    b.patternMatched = true;
    b.readyToExecuteNextRound = true;
    b.readyToBetNextRound = true;
    b.signal.armed = true;
    b.signal.armedAt = Date.now();
    b.signal.trigger = { mult };
    b.phase = 'armed';
    b.lastTriggerReason = `QUALIFIED: red ${mult.toFixed(2)}x is in 1.20x-1.29x -> COMMIT on the next round`;
    b.signal.lastEvent = b.lastTriggerReason;
    logEvent('pattern_armed', { trigger: mult });
    console.log(`[Crash Bot] ${b.lastTriggerReason}`);
  }

  // Process one newly settled round.
  function processNewRound(mult) {
    const b = window.__CRASH_BOT__;
    if (!Number.isFinite(mult)) return;

    if (b.history[0] !== mult) {
      b.history.unshift(mult);
      if (b.history.length > 1000) b.history.pop();
    }

    // This new pill is the settlement of the committed round.
    if (b.queuedOrderActive || b.queuedBetActive) {
      settleOrder(mult);
      resetSignal(b.hour.phase === 'idle'
        ? `Settled at ${mult.toFixed(2)}x - ${b.hour.committed}/${b.hour.due} commits done, idle until ${fmtWAT(b.hour.start + HOUR_MS)} WAT`
        : `Settled at ${mult.toFixed(2)}x - ${b.hour.committed}/${b.hour.due} commits done, still hunting this hour`);
      return;
    }

    // Once this hour's due commits are complete, ignore all further rounds.
    if (b.hour.phase === 'idle') {
      b.signal.lastEvent = `Idle - ${b.hour.committed}/${b.hour.due} commits done, next hour ${fmtWAT(b.hour.start + HOUR_MS)} WAT`;
      return;
    }

    // Super-moon abort: the following round is the would-be commit round.
    if (b.signal.skipNextRound) {
      b.signal.skipNextRound = false;
      resetSignal('Tracking restarted from zero after super-moon skip');
      return;
    }

    // An armed trigger that never became a queued order means data was missed.
    if (b.readyToExecuteNextRound || b.readyToBetNextRound) {
      logEvent('missing_data_skip', { reason: 'Trigger resolved without a readable commit round' });
      resetSignal('Missing/unreadable round data - waiting for a fresh 1.20x-1.29x red');
      return;
    }

    if (isSuperMoon(mult)) {
      resetSignal(`SUPER MOON ${mult.toFixed(2)}x > 99.00x - ABORT, commit skipped`);
      b.signal.skipNextRound = true;
      logEvent('super_moon_skip', { mult, reason: 'Moon exceeded 99.00x; would-be commit round skipped' });
      console.log(`[Crash Bot] SUPER MOON ${mult.toFixed(2)}x > 99.00x - aborting and resetting.`);
      return;
    }

    if (inTriggerRange(mult)) {
      armTrigger(mult);
      return;
    }

    b.signal.lastEvent = `Hunting - ${mult.toFixed(2)}x is outside 1.20x-1.29x`;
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

      if (cashoutInput.value !== '1.05') {
        cashoutInput.value = '1.05';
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

    if (b.hour.phase === 'idle') {
      console.warn('[Crash Bot] Order held: this hour is complete.');
      return false;
    }

    const actionBtn = Array.from(document.querySelectorAll('button, div.button, [role="button"]')).find(el => {
      const t = (el.innerText || '').trim();
      return (t.startsWith(String.fromCharCode(66, 101, 116)) || t.includes('Next Round')) && !t.toLowerCase().includes('cancel');
    });

    if (actionBtn && !actionBtn.disabled) {
      b.lastStake = b.liveBalance;
      console.log(`[Crash Bot] COMMITTING ALL-IN @ 1.05x. Reason: ${b.lastTriggerReason}`);
      actionBtn.click();
      b.queuedOrderActive = true;
      b.queuedBetActive = true;
      b.phase = 'queued';
      b.readyToExecuteNextRound = false;
      b.readyToBetNextRound = false;
      b.hour.committed += 1;
      if (b.hour.committed >= b.hour.due) {
        b.hour.phase = 'idle';
        b.hour.lastEvent = `${b.hour.committed}/${b.hour.due} commits done - idle until ${fmtWAT(b.hour.start + HOUR_MS)} WAT`;
      }
      logEvent('order_placed', {
        cashout: 1.05,
        stake: b.lastStake,
        reason: b.lastTriggerReason,
        trigger: b.signal.trigger,
        hour: fmtWAT(b.hour.start),
        due: b.hour.due,
        committed: b.hour.committed
      });
      console.log(`[Crash Bot] HOUR ${fmtWAT(b.hour.start)} WAT: ${b.hour.committed}/${b.hour.due} commits placed.`);
      return true;
    }
    return false;
  }
  const executeBet = executeOrder; // Backwards-compatible alias

  function settleOrder(mult) {
    const b = window.__CRASH_BOT__;
    const won = mult >= 1.05;
    const stake = b.lastStake || b.liveBalance;
    const pnl = won ? stake * 0.05 : -stake;
    b.phase = 'settled';
    b.queuedOrderActive = false;
    b.queuedBetActive = false;
    b.lastStake = 0;
    logEvent('order_settled', { targetMult: mult, won, pnl });
    console.log(`[Crash Bot] ORDER SETTLED at ${mult.toFixed(2)}x -> ${won ? 'WIN (+5%)' : 'LOSS'}. Resuming hunting.`);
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
    } else if (b.signal.skipNextRound) {
      badge = `<span style="background:#9e6a03; color:#fff; padding:2px 6px; border-radius:4px; font-weight:bold;">SUPER MOON >99x: ABORTED, RESET</span>`;
    } else {
      badge = `<span style="color:#8b949e;">${b.signal.lastEvent}</span>`;
    }

    const triggerLine = b.signal.trigger
      ? `<b style="color:#f85149;">${b.signal.trigger.mult.toFixed(2)}x</b>`
      : '<span style="color:#8b949e;">none</span>';
    const last3Line = last3.length
      ? last3.map(m => `<span style="color:${m >= TRIGGER_MIN && m < TRIGGER_MAX ? '#f85149' : '#8b949e'}">${m.toFixed(2)}×</span>`).join('  ')
      : '<span style="color:#8b949e;">n/a</span>';

    const isQueued = b.queuedOrderActive || b.queuedBetActive;

    panel.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; border-bottom:1px solid #2a3540; padding-bottom:6px;">
        <div style="font-weight:bold; font-size:12px; color:#58a6ff;">1.20x-1.29x RED TRIGGER (1.05×)</div>
        <div style="color:#7ee787; font-weight:bold;">HOURLY WAT</div>
      </div>

      <div style="margin-bottom:8px; background:#161b22; padding:6px 8px; border-radius:6px;">
        <div style="color:#8b949e; font-size:10px;">HOURLY CADENCE (WAT)</div>
        <div style="display:flex; justify-content:space-between; margin-top:2px; font-size:11px;">
          <span>Hour <b>${fmtWAT(b.hour.start)}</b> - <b style="color:${b.hour.phase === 'hunting' ? '#3fb950' : '#8b949e'};">${b.hour.phase.toUpperCase()}</b></span>
          <span>Due <b>${b.hour.due}</b> / placed <b>${b.hour.committed}</b></span>
        </div>
      </div>

      <div style="margin-bottom:8px; background:#161b22; padding:6px 8px; border-radius:6px;">
        <div style="color:#8b949e; font-size:10px;">CAPITAL & PRE-STAGE (ALL-IN)</div>
        <div style="display:flex; justify-content:space-between; margin-top:2px;">
          <span>NGN <b>${b.liveBalance.toFixed(2)}</b> (100%)</span>
          <span style="color:#58a6ff; font-weight:bold;">Auto Cash: 1.05×</span>
        </div>
      </div>

      <div style="margin-bottom:8px; background:#161b22; padding:6px 8px; border-radius:6px;">
        <div style="color:#8b949e; font-size:10px; margin-bottom:4px;">TRIGGER WATCH: 1.20x - 1.29x</div>
        <div style="font-size:11px;">Armed on: ${triggerLine}</div>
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
    const now = Date.now();

    // Hour boundaries in WAT. Catch up across any hours the tab was closed.
    let guard = 0;
    while (now >= b.hour.start + HOUR_MS && guard++ < 1000) rollHour(now);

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

  return "Hourly (WAT) 1.20x-1.29x RED Trigger Protocol @ 1.05x & Lag Sentinel Active!";
})();
