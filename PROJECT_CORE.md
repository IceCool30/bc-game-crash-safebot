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

The engine executes the **24/7 Two-Round Range Trigger Protocol**:
* **The Mathematical Edge**: At **`1.05×`**, the baseline mathematical win probability of any individual round is **`94.29%`** ($99 / 105$).
* **The Two-Round Signal**:
  - **Round 1**: Any settled round in the inclusive range **`1.30× – 1.85×`**.
  - **Round 2**: Immediately following Round 1, it must be **strictly higher than Round 1** AND within **`1.50× – 10.00×`** (inclusive).
  - **Chained Round 1**: If Round 2 fails `> Round 1` but is itself in **`1.30× – 1.85×`**, Round 2 immediately becomes the new Round 1; otherwise tracking resets.
* **Execution Point**: The stake is committed on the round **immediately following** Round 2 (Round 3).
* **Super-Moon Abort**: A Moon **above $99.00\times$** aborts and resets wherever it appears, and the would-be commit round is **skipped**.
* **Zero-Based Startup**: Tracking always begins from zero; pre-existing history pills are never counted.
* **24/7 Continuous Hunting**: Scans and commits continuously 24/7 with no hourly cap or idle window.
* **Pre-Flight Lag & Motion Sentinel**: Uses real-time `requestAnimationFrame` delta tracking to hold execution whenever the Crash curve/countdown stutters.
* **Emergency Abort**: Automatically clicks "Cancel" on a queued order if lag strikes or pattern invalidates before the round starts.

---

## 2. Immutable Operational Rules

| Rule | Specification | Guardrail Enforcement |
| :--- | :--- | :--- |
| **Auto Cash Out** | **`1.05×`** | Hardcoded. Never increased for "extra profit" or reduced below 1.05x. |
| **Stake Allocation** | **100% All-In Compounding (Just-In-Time)** | Amount input is strictly zeroed (`0`) during hunting, populated with 100% balance when the range trigger arms, and wiped back to `0` immediately upon settlement. |
| **Cadence Limit** | **24/7 Continuous Hunting** | Scans and executes 24/7 with no hourly cap or idle window. |
| **Pattern Trigger** | **R1 `1.30× – 1.85×` ➔ R2 `> R1` & `1.50× – 10.00×`** | Two-round sequence. If R2 fails `> R1` but is in `1.30× – 1.85×`, R2 becomes the new Round 1. |
| **Super-Moon Abort** | **Moon $> 99.00\times$** | Aborts and resets wherever it appears; the would-be commit round is skipped. |
| **Execution Point** | **Immediate Next Round (Round 3)** | Order executed for the round immediately following Round 2. |
| **Startup / Missing Data** | **Zero-based, skip-on-ambiguity** | Tracking begins from zero on every injection. Unreadable rounds between trigger and commit abort the pattern and wait for a fresh trigger. |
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
    Hunt["🔍 Phase: 24/7 HUNTING<br/>reset signal from zero"] --> CheckR1{"New settled round"}
    CheckR1 -- "Moon > 99.00x" --> SuperSkip["ABORT: SKIP would-be commit<br/>Reset to 0"] --> Hunt
    CheckR1 -- "In 1.30x-1.85x (Round 1)" --> WatchR2["👀 Watching Round 2<br/>Need > R1 and 1.50x-10.00x"]
    CheckR1 -- "Outside 1.30x-1.85x" --> Hunt

    WatchR2 --> CheckR2{"Round 2 settles"}
    CheckR2 -- "Moon > 99.00x" --> SuperSkip
    CheckR2 -- "> R1 and 1.50x-10.00x" --> LagCheck{"Lag Sentinel Check<br/>Smooth Frame Rate for 3s?"}
    CheckR2 -- "Failed, but in 1.30x-1.85x" --> WatchR2
    CheckR2 -- "Failed, outside 1.30x-1.85x" --> Hunt
    
    LagCheck -- "Lag Spike / Stutter (dt > 200ms)" --> LagHold["⚠️ HOLD (LAG DETECTED)<br/>Stake = 0, Waiting for Smooth Flight"]
    LagHold --> LagCheck
    
    LagCheck -- "Smooth Flight (60 FPS)" --> QueueBet["🚀 QUEUE ORDER (Next Round)<br/>100% All-In @ 1.05x Auto Cash Out"]
    
    QueueBet --> CountdownWindow{"Countdown Window (6.0s ➔ 0.0s)"}
    
    CountdownWindow -- "Lag Spike Detected" --> Abort["🚨 EMERGENCY CANCEL<br/>Click Cancel, Zero Stake, Hold"]
    CountdownWindow -- "Unreadable round / pattern reset" --> Abort
    CountdownWindow -- "No settlement within 90s" --> Abort
    Abort --> Hunt
    
    CountdownWindow -- "Round Launches Cleanly" --> Flight["🛸 Round In Flight<br/>Waiting for Auto Cash Out @ 1.05x"]
    
    Flight -- "Multiplier >= 1.05x" --> Win["🏆 WIN (+5% Compounding)<br/>Balance Updated, Return to Hunting"]
    Flight -- "Instant Bust < 1.05x" --> Loss["💥 LOSS<br/>Audit Logged, Return to Hunting"]
    
    Win --> Hunt
    Loss --> Hunt
```

---

## 5. In-Page Zero-Token Operations & Disaster Recovery

* **Zero Token Burn**: The engine operates purely inside the Chromium DOM via `setInterval` and `requestAnimationFrame`. No background LLM tool polling loops.
* **Disaster Recovery**:
  1. Open BC.Game Crash tab: `https://bc.game/game/crash`.
  2. Inject `crash-agent/src/in-page-engine.js` via `preview_evaluate`.
  3. Confirm `#__crash_bot_panel` mounts and displays `1.30-1.85 -> 1.50-10.00 (1.05×)` and `24/7 HUNTING`.
