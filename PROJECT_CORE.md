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

The engine executes the **4+ Red ➔ Green/Moon Pair Protocol**:
* **The Mathematical Edge**: At **`1.05×`**, the baseline mathematical win probability of any individual round is **`94.29%`** ($99 / 105$).
* **The Streak Signal**: Track **consecutive Red rounds** ($1.00\times - 1.99\times$). Arming requires at least **4** reds, then **two consecutive non-red rounds** in the set **Green➔Green, Green➔Moon, Moon➔Green**. **Moon➔Moon does not arm** and resets the tracking line. A lone non-red without a qualifying partner is counted into the ongoing streak and tracking continues. Rounds preceding the streak are irrelevant.
* **Execution Point**: The stake is committed on the round **immediately following** the qualifying pair's second round.
* **Super-Moon Abort**: A Moon **above $99.00\times$** aborts and resets wherever it appears (alone or in a pair), and the would-be commit round is **skipped**.
* **Zero-Based Startup**: Tracking always begins from zero; pre-existing history pills are never counted.
* **Continuous Active Hunting**: Uncapped hourly limits allow the bot to actively hunt 24/7 whenever the trigger pattern presents itself.
* **Pre-Flight Lag & Motion Sentinel**: Uses real-time `requestAnimationFrame` delta tracking to hold execution whenever the Crash curve/countdown stutters.
* **Emergency Abort**: Automatically clicks "Cancel" on a queued order if lag strikes or pattern invalidates before the round starts.

---

## 2. Immutable Operational Rules

| Rule | Specification | Guardrail Enforcement |
| :--- | :--- | :--- |
| **Auto Cash Out** | **`1.05×`** | Hardcoded. Never increased for "extra profit" or reduced below 1.05x. |
| **Stake Allocation** | **100% All-In Compounding (Just-In-Time)** | Amount input is strictly zeroed (`0`) during hunting, populated with 100% balance when the streak trigger arms, and wiped back to `0` immediately upon settlement. |
| **Cadence Limit** | **Continuous Active Hunting** | No hourly restriction. Hunts 24/7 across all market cycles. |
| **Pattern Trigger** | **`4+ Red` ➔ `Green/Moon Pair`** | After $\ge 4$ consecutive reds, require two consecutive non-reds: **G+G, G+M or M+G arms**; **M+M resets** and hunts a fresh streak. A lone non-red counts into the ongoing streak; tracking continues. Prior rounds do not matter. |
| **Super-Moon Abort** | **Moon $> 99.00\times$** | Aborts and resets wherever it appears (alone or in a pair); the would-be commit round is skipped. |
| **Execution Point** | **Immediate Next Round** | Order executed for the round immediately following the qualifying pair's second round. |
| **Startup / Missing Data** | **Zero-based, skip-on-ambiguity** | Tracking begins from zero on every injection. Unreadable rounds between trigger and commit abort the pattern and wait for a fresh one. |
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
    Hunt["🔍 Phase: HUNTING (Active 24/7)<br/>Streak starts at 0 on boot"] --> Check{"New settled round"}
    
    Check -- "Red (1.00-1.99x)" --> Streak["Count consecutive REDs<br/>Arm eligible at 4+"]
    Streak --> Hunt
    Check -- "Non-red with streak < 4" --> Reset["Reset to 0"] --> Hunt
    Check -- "First Green/Moon after 4+ reds" --> Pair["Hold first half of pair<br/>Count into streak"]
    Pair --> Hunt
    Check -- "Second of G+G / G+M / M+G" --> LagCheck{"Lag Sentinel Check<br/>Smooth Frame Rate for 3s?"}
    Check -- "Second of M+M" --> Reset
    Check -- "Moon > 99.00x (anywhere)" --> SuperSkip["ABORT: SKIP would-be commit<br/>Reset to 0"] --> Hunt
    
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
  3. Confirm `#__crash_bot_panel` mounts and displays `4+ RED -> GREEN/MOON PAIR (1.05×)` and `CONTINUOUS`.
