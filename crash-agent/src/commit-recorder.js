// BC.Game Crash: PASSIVE commit-rule recorder.
// Records every settled round, whether it wins or loses, with the commit-rule
// classification: moon >= 14.00x -> the very next round is the commit round,
// auto cash out 1.05x, 100% all-in. No clicks, no stake input, no reload.
// Replays the public round feed only; it never touches the betting engine.

(() => {
  if (window.__commit_rec_interval) {
    clearInterval(window.__commit_rec_interval);
    window.__commit_rec_interval = null;
  }

  const KEY = '__commit_rule_tape_v1';
  const MOON_MIN = 14.00;
  const CASHOUT = 1.05;
  const MAX_ROUNDS = 5000;

  let rounds = [];
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (Array.isArray(saved)) rounds = saved;
  } catch (e) {
    rounds = [];
  }

  window.__commit_rec = {
    recording: true,
    startedAt: new Date().toISOString(),
    rounds,
    count: () => rounds.length,
    dump: () => JSON.stringify(rounds, null, 1),
    tail: (n) => JSON.stringify(rounds.slice(-(n || 20)), null, 1),
    stop: () => {
      window.__commit_rec.recording = false;
      return 'recorder stopped';
    }
  };

  function getPills() {
    const out = [];
    const els = document.querySelectorAll('span.whitespace-nowrap.font-extrabold');
    for (const el of els) {
      const t = (el.innerText || '').trim();
      if (!/^\d+(\.\d+)?[×x]$/.test(t)) continue;
      const mult = parseFloat(t.replace(/[^0-9.]/g, ''));
      if (!Number.isFinite(mult)) continue;
      const parent = el.parentElement;
      const idText = parent && parent.children[0] ? (parent.children[0].innerText || '').trim() : '';
      const id = /^\d+$/.test(idText) ? Number(idText) : null;
      out.push({ id, mult, x: el.getBoundingClientRect().x });
    }
    out.sort((a, b) => b.x - a.x);
    return out;
  }

  let lastSig = null;
  let lastId = null;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(rounds)); } catch (e) { /* storage unavailable */ }
  }

  function renderHud() {
    let panel = document.getElementById('__commit_rec_panel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = '__commit_rec_panel';
      panel.style.cssText = 'position:fixed;bottom:12px;left:12px;background:rgba(9,13,18,0.94);border:1px solid #2a3540;border-radius:8px;padding:8px 10px;font:11px ui-monospace,Menlo,monospace;color:#e6edf3;z-index:2147483647;pointer-events:none;';
      document.body.appendChild(panel);
    }
    const commits = rounds.filter(r => r.commitRound).length;
    const wins = rounds.filter(r => r.commitRound && r.win === true).length;
    panel.innerHTML = '<div style="color:#58a6ff;font-weight:bold;">PASSIVE COMMIT-RULE RECORDER</div>' +
      '<div style="margin-top:3px;">MOON ≥14.00× → NEXT ROUND @ 1.05×</div>' +
      '<div style="margin-top:3px;color:#3fb950;">' + (window.__commit_rec.recording ? '● RECORDING' : '○ STOPPED') +
      ' &nbsp; rounds: ' + rounds.length + ' &nbsp; commits: ' + commits + ' &nbsp; wins: ' + wins + '</div>';
  }

  function tick() {
    if (!window.__commit_rec.recording) return;
    const pills = getPills();
    if (!pills.length) return;
    const newest = pills[0];
    const sig = pills.map(p => (p.id === null ? '' : p.id) + ':' + p.mult).join('|');

    if (sig === lastSig) { renderHud(); return; }
    lastSig = sig;

    // Seed from zero: pills already on screen are never counted.
    if (lastId === null) {
      lastId = newest.id;
      renderHud();
      return;
    }
    if (newest.id !== null && lastId !== null && newest.id <= lastId) { renderHud(); return; }
    lastId = newest.id !== null ? newest.id : lastId;

    const prev = rounds.length ? rounds[rounds.length - 1] : null;
    // The round right after a moon is the commit round. A moon that lands on
    // the commit round settles the bet and is never itself a new trigger.
    const commitRound = !!(prev && prev.triggerMoon && !prev.commitSettled);
    const isMoon = newest.mult >= MOON_MIN && !commitRound;
    const win = commitRound ? newest.mult >= CASHOUT : null;

    rounds.push({
      n: rounds.length + 1,
      ts: new Date().toISOString(),
      id: newest.id,
      mult: newest.mult,
      prevMult: prev ? prev.mult : null,
      isMoon,
      triggerMoon: isMoon ? newest.mult : null,
      commitRound,
      commitSettled: commitRound,
      cashout: CASHOUT,
      win,
      pnlUnits: commitRound ? (win ? CASHOUT - 1 : -1) : null,
      source: 'public-round-feed'
    });

    if (rounds.length > MAX_ROUNDS) rounds.shift();
    save();
    renderHud();
  }

  window.__commit_rec_interval = setInterval(tick, 100);
  tick();
  return 'PASSIVE COMMIT-RULE RECORDER ACTIVE: every round logged @ 14.00x -> next round @ 1.05x';
})();
