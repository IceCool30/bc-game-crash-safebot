// BC.Game Crash: PASSIVE green-rule recorder.
// Additive to the moon recorder. Never clicks, never writes stake inputs, never reloads.
// Rule: green 3.00x-3.99x commits the very next round at 1.02x all-in. After a
// green commit, further greens are skipped until a red round (< 2.00x) settles.
// A skipped green does not consume the gate; a cancelled commit keeps it closed.

(() => {
  if (window.__green_rec_interval) {
    clearInterval(window.__green_rec_interval);
    window.__green_rec_interval = null;
  }

  const KEY = '__green_rule_tape_v1';
  const GREEN_MIN = 3.00;
  const GREEN_MAX = 3.99;
  const RED_MAX = 2.00;
  const CASHOUT = 1.02;
  const MAX_ROUNDS = 5000;

  let rounds = [];
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (Array.isArray(saved)) rounds = saved;
  } catch (e) {
    rounds = [];
  }

  let gateClosed = false;
  let armed = false;

  window.__green_rec = {
    recording: true,
    startedAt: new Date().toISOString(),
    rounds,
    count: () => rounds.length,
    dump: () => JSON.stringify(rounds, null, 1),
    tail: (n) => JSON.stringify(rounds.slice(-(n || 20)), null, 1),
    state: () => ({ gateClosed, armed }),
    stop: () => {
      window.__green_rec.recording = false;
      return 'green recorder stopped';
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

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(rounds)); } catch (e) { /* storage unavailable */ }
  }

  let lastSig = null;
  let lastId = null;

  function tick() {
    if (!window.__green_rec.recording) return;
    const pills = getPills();
    if (!pills.length) return;
    const newest = pills[0];
    const sig = pills.map(p => (p.id === null ? '' : p.id) + ':' + p.mult).join('|');

    if (sig === lastSig) return;
    lastSig = sig;

    // Seed from zero: pills already on screen are never counted.
    if (lastId === null) {
      lastId = newest.id;
      return;
    }
    if (newest.id !== null && lastId !== null && newest.id <= lastId) return;
    lastId = newest.id !== null ? newest.id : lastId;

    const prev = rounds.length ? rounds[rounds.length - 1] : null;
    const mult = newest.mult;
    const red = mult < RED_MAX;
    if (red) gateClosed = false;

    // A pending green trigger commits on the immediately following round only.
    const commitRound = armed;
    armed = false;

    const isGreen = mult >= GREEN_MIN && mult <= GREEN_MAX;
    let greenTrigger = false;
    let greenSkipped = false;
    let skipReason = null;
    if (isGreen && !commitRound) {
      if (!gateClosed) {
        greenTrigger = true;
        gateClosed = true;
        armed = true;
      } else {
        greenSkipped = true;
        skipReason = 'no red since last green commit';
      }
    }

    const win = commitRound ? mult >= CASHOUT : null;
    rounds.push({
      n: rounds.length + 1,
      ts: new Date().toISOString(),
      id: newest.id,
      mult,
      prevMult: prev ? prev.mult : null,
      isRed: red,
      isGreen,
      greenTrigger,
      greenSkipped,
      skipReason,
      commitRound,
      cashout: CASHOUT,
      win,
      pnlUnits: commitRound ? (win ? CASHOUT - 1 : -1) : null,
      gateClosedAfter: gateClosed,
      source: 'public-round-feed'
    });

    if (rounds.length > MAX_ROUNDS) rounds.shift();
    save();
  }

  window.__green_rec_interval = setInterval(tick, 100);
  tick();
  return 'PASSIVE GREEN RECORDER ACTIVE: 3.00-3.99x -> next round @ 1.02x, gate needs red < 2.00x';
})();
