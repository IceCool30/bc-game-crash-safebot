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

The engine executes the **24/7 Moon → Next-Round Commit Protocol**:
* **The Mathematical Edge**: At **`1.05×`**, the baseline mathematical win probability of any individual round is **`94.29%`** ($99 / 105$).
* **The Moon Signal** (a *moon* is any settled round at or above **`14.00×`**):
  - **The very next round is the commit round** — no skip round, no waiting.
  - **No weak-prefix veto**: the round before the moon is not inspected.
  - **No quiet window**: the next moon at or above `14.00×` triggers again immediately.
  - A moon landing **on the commit round itself** is already cashed at `1.05×` and is never a second trigger.
  - Moons below `14.00×` do nothing.
* **Zero-Based Startup**: Watching always begins from zero; pre-existing history pills are never counted.
* **The Green Signal (additive)**: any settled round from **`3.00×` through `3.99×`** also commits on the very next round at `1.05×` all-in. After a green commit, further greens are skipped until a **red** (any multiplier below `2.00×`) settles. Skipped greens do not consume the gate; cancelled commits keep it closed. Moon and green are independent; one bet if both target the same round.
* **24/7 Continuous Hunting**: Scans and commits continuously 24/7 with no hourly cap or idle window.
* **Pre-Flight Lag & Motion Sentinel**: Uses real-time `requestAnimationFrame` delta tracking to hold execution whenever the Crash curve/countdown stutters.
* **Emergency Abort**: Automatically clicks "Cancel" on a queued order if lag strikes or the trade is cancelled before the round starts.

---

## 2. Immutable Operational Rules

| Rule | Specification | Guardrail Enforcement |
| :--- | :--- | :--- |
| **Auto Cash Out** | **`1.05×`** | Hardcoded. Never increased for "extra profit" or reduced below 1.05x. |
| **Stake Allocation** | **100% All-In Compounding (Just-In-Time)** | Amount input is strictly zeroed (`0`) during hunting, populated with 100% balance when the range trigger arms, and wiped back to `0` immediately upon settlement. |
| **Cadence Limit** | **24/7 Continuous Hunting** | Scans and executes 24/7 with no hourly cap or idle window. |
| **Moon Trigger** | **Moon ≥ `14.00×`** | Every moon commits on the very next round; the round before it is not inspected. |
| **Moon After Moon** | **Not a separate rule** | A moon on the commit round settles the order at `1.05×` and does not re-trigger. |
| **Post-Commit Quiet** | **None** | No quiet window; the next moon at or above `14.00×` triggers immediately. |
| **Execution Point** | **The round immediately after the moon** | Order executed for the first round after the moon settles. |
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
    Check -- "Not a moon (below 14.00x)" --> Hunt
    Check -- "Moon ≥ 14.00x (round before it is irrelevant)" --> LagCheck{"Lag Sentinel Check<br/>Smooth Frame Rate?"}

    LagCheck -- "Lag Spike / Stutter (dt > 200ms)" --> LagHold["⚠️ HOLD (LAG DETECTED)<br/>Stake = 0, Waiting for Smooth Flight"]
    LagHold --> LagCheck

    LagCheck -- "Smooth Flight (60 FPS)" --> QueueBet["🚀 COMMIT THE VERY NEXT ROUND<br/>100% All-In @ 1.05x Auto Cash Out"]

    QueueBet --> CountdownWindow{"Countdown Window (6.0s ➔ 0.0s)"}

    CountdownWindow -- "Lag Spike Detected" --> Abort["🚨 EMERGENCY CANCEL<br/>Click Cancel, Zero Stake, Hold"]
    CountdownWindow -- "Unreadable round / trade cancelled" --> Abort
    CountdownWindow -- "No settlement within 90s" --> Abort
    Abort --> Hunt

    CountdownWindow -- "Round Launches Cleanly" --> Flight["🛸 Round In Flight<br/>Waiting for Auto Cash Out @ 1.05x"]

    Flight -- "Multiplier >= 1.05x" --> Win["🏆 WIN (+5% Compounding)<br/>back to watching"]
    Flight -- "Instant Bust < 1.05x" --> Loss["💥 LOSS<br/>back to watching"]

    Win --> Hunt
    Loss --> Hunt
```

---

## 5. In-Page Zero-Token Operations & Disaster Recovery

* **Zero Token Burn**: The engine operates purely inside the Chromium DOM via `setInterval` and `requestAnimationFrame`. No background LLM tool polling loops.
* **Disaster Recovery**:
  1. Open BC.Game Crash tab: `https://bc.game/game/crash`.
  2. Inject `crash-agent/src/in-page-engine.js` via `preview_evaluate`.
  3. Confirm `#__crash_bot_panel` mounts and displays `MOON ≥14.00× OR GREEN 3.00-3.99× → COMMIT NEXT ROUND (1.05×)` and `24/7 HUNTING`.
