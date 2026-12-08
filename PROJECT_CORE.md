# PROJECT_CORE.md: BC.Game Crash SafeBot Core Architecture

> [!CRITICAL]
> **IMMUTABLE CORE SPECIFICATION FOR BC.GAME CRASH SAFEBOT**
> This document defines the exact architecture, rules, pattern detection, lag sentinels, and emergency fail-safes.
> No agent may alter these rules unless explicitly ordered by the user.

---

## 1. Executive Summary & Purpose

The BC.Game Crash SafeBot is an autonomous, zero-token in-browser engine designed to capture high-probability compounding growth while guarding against the two most lethal vulnerabilities in Crash multiplier environments:
1. **Lag & Desynchronization Traps**: Executing orders during browser frame drops, packet loss, or canvas freezes where cashout requests fail to register.
2. **Timing & Stagnation Traps**: Staking during unverified market phases without clear momentum signals.

The engine executes the **24/7 Moon Skip-Commit Protocol**:
* **The Mathematical Edge**: At **`1.02×`**, the baseline mathematical win probability of any individual round is **`97.06%`** ($99 / 102$).
* **The Moon Signal** (a *moon* is any settled round at or above **`10.00×`**):
  - **M1 — Trusted moon**: the round immediately before the moon was **above `1.10×`** → skip the next round, then commit on the round after that skip.
  - **M2 — Weak round before the moon**: the round immediately before the moon was **`1.10×` or below** → no commit; skip the next round and the would-be commit round, then resume watching.
  - **M3 — Moon after a moon**: if the round immediately after a moon is itself a moon → cancel the trade and resume watching on the next round.
  - **M4 — Quiet window after a commit**: the next **3 rounds** after a commit are quiet; moons inside them are ignored and watching resumes on the 4th round. A moon on the commit round itself is never a trigger.
* **Zero-Based Startup**: Watching always begins from zero; pre-existing history pills are never counted.
* **24/7 Continuous Hunting**: Scans and commits continuously 24/7 with no hourly cap or idle window.
* **Pre-Flight Lag & Motion Sentinel**: Uses real-time `requestAnimationFrame` delta tracking to hold execution whenever the Crash curve/countdown stutters.
* **Emergency Abort**: Automatically clicks "Cancel" on a queued order if lag strikes or the trade is cancelled before the round starts.

---

## 2. Immutable Operational Rules

| Rule | Specification | Guardrail Enforcement |
| :--- | :--- | :--- |
| **Auto Cash Out** | **`1.02×`** | Hardcoded. Never increased for "extra profit" or reduced below 1.02x. |
| **Stake Allocation** | **100% All-In Compounding (Just-In-Time)** | Amount input is strictly zeroed (`0`) during hunting, populated with 100% balance when the range trigger arms, and wiped back to `0` immediately upon settlement. |
| **Cadence Limit** | **24/7 Continuous Hunting** | Scans and executes 24/7 with no hourly cap or idle window. |
| **Moon Trigger** | **Moon ≥ `10.00×`** | A moon with a round above `1.10×` before it: skip 1 round, then commit. A moon after a `≤ 1.10×` round: sit out 2 rounds, no bet. |
| **Moon After Moon** | **M3 cancellation** | If the round right after a moon is also a moon, the trade is cancelled and watching resumes next round. |
| **Post-Commit Quiet** | **3 quiet rounds** | After a commit round, moons are ignored for the next 3 rounds; watching resumes on the 4th. |
| **Execution Point** | **Round after the post-moon skip** | Order executed for the round immediately following the skipped round. |
| **Startup / Missing Data** | **Zero-based, skip-on-ambiguity** | Watching begins from zero on every injection. Unreadable rounds between a moon and the commit abort the trade and wait for a fresh moon. |
| **Lag & Motion Sentinel** | **Real-Time Frame Rate Monitor** | Tracks frame deltas via `requestAnimationFrame`. If $\Delta t > 200\text{ms}$, flags lag and holds orders. Requires 3s clean flight to clear. |
| **Emergency Abort** | **Queued Order Cancellation** | If an order is queued and lag strikes or pattern verification fails, clicks **`Cancel`** immediately before the round launches. |

---

## 3. System Architecture & Components

```
bc-game-crash-safebot/
├── crash-agent/
│   ├── config.json              # Platform & logging configuration
│   ├── data/
│   │   └── hourly.jsonl         # Compounding audit ledger & execution records
│   └── src/
│       └── in-page-engine.js    # Master in-browser DOM automation engine
├── skills/
│   └── bc-game-crash-safebot/
│       └── SKILL.md             # Autonomous operational runbook & skills spec
├── PROJECT_CORE.md              # Project architectural blueprint (this file)
└── AGENTS.md                    # Immutable directives for all AI agents
```

---

## 4. State Machine Diagram

```mermaid
flowchart TD
    Hunt["🔍 Phase: WATCHING 24/7<br/>starts from zero"] --> Check{"New settled round"}
    Check -- "Moon ≥ 10.00x, round before it > 1.10x" --> Skip1["⏭️ SKIP 1 round"]
    Check -- "Moon ≥ 10.00x, round before it ≤ 1.10x" --> Skip2["⏭️ SKIP 2 rounds<br/>no bet, then watch again"]
    Check -- "Not a moon" --> Hunt

    Skip1 --> Check2{"Next round is a moon?"}
    Check2 -- "Yes (M3)" --> Cancel["🚫 TRADE CANCELLED<br/>watch again next round"] --> Hunt
    Check2 -- "No" --> LagCheck{"Lag Sentinel Check<br/>Smooth Frame Rate for 3s?"}
    Skip2 --> Hunt
    
    LagCheck -- "Lag Spike / Stutter (dt > 200ms)" --> LagHold["⚠️ HOLD (LAG DETECTED)<br/>Stake = 0, Waiting for Smooth Flight"]
    LagHold --> LagCheck
    
    LagCheck -- "Smooth Flight (60 FPS)" --> QueueBet["🚀 QUEUE ORDER (Next Round)<br/>100% All-In @ 1.02x Auto Cash Out"]
    
    QueueBet --> CountdownWindow{"Countdown Window (6.0s ➔ 0.0s)"}
    
    CountdownWindow -- "Lag Spike Detected" --> Abort["🚨 EMERGENCY CANCEL<br/>Click Cancel, Zero Stake, Hold"]
    CountdownWindow -- "Unreadable round / trade cancelled" --> Abort
    CountdownWindow -- "No settlement within 90s" --> Abort
    Abort --> Hunt
    
    CountdownWindow -- "Round Launches Cleanly" --> Flight["🛸 Round In Flight<br/>Waiting for Auto Cash Out @ 1.02x"]
    
    Flight -- "Multiplier >= 1.02x" --> Win["🏆 WIN (+2% Compounding)<br/>3 quiet rounds, then watch"]
    Flight -- "Instant Bust < 1.02x" --> Loss["💥 LOSS<br/>3 quiet rounds, then watch"]
    
    Win --> Quiet["😴 QUIET 3 rounds<br/>moons ignored"]
    Loss --> Quiet
    Quiet --> Hunt
```

---

## 5. In-Page Zero-Token Operations & Disaster Recovery

* **Zero Token Burn**: The engine operates purely inside the Chromium DOM via `setInterval` and `requestAnimationFrame`. No background LLM tool polling loops.
* **Disaster Recovery**:
  1. Open BC.Game Crash tab: `https://bc.game/game/crash`.
  2. Inject `crash-agent/src/in-page-engine.js` via `preview_evaluate`.
  3. Confirm `#__crash_bot_panel` mounts and displays `MOON ≥10.00× → SKIP → COMMIT (1.02×)` and `24/7 HUNTING`.
