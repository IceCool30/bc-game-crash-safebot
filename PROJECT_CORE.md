# PROJECT_CORE.md: BC.Game Crash SafeBot Core Architecture

> [!CRITICAL]
> **IMMUTABLE CORE SPECIFICATION FOR BC.GAME CRASH SAFEBOT**
> This document defines the exact architecture, rules, pattern detection, lag sentinels, and emergency fail-safes.
> No agent may alter these rules unless explicitly ordered by the user.

---

## 1. Executive Summary & Purpose

The BC.Game Crash SafeBot is an autonomous, zero-token in-browser engine designed to execute precisely-timed commits while guarding against the two most lethal vulnerabilities in Crash multiplier environments:
1. **Lag & Desynchronization Traps**: Executing orders during browser frame drops, packet loss, or canvas freezes where cashout requests fail to register.
2. **Timing & Stagnation Traps**: Staking without a completed pattern signal.

The engine executes the **Continuous 3-Red → +3 Commit Protocol (24/7 Hunting)**:
* **The Mathematical Edge**: At **`1.02×`**, the baseline mathematical win probability of any individual round is approximately **`98.0%`** ($1/1.02$).
* **Colour definition**: **RED** = settled round below **`2.00×`**; **GREEN** = **`2.00×`** or above.
* **The Trigger**: a run of **3 consecutive reds**. Runs may be longer — there is one trigger per run, and a green resets the counter.
* **The Commit Round**: the **3rd settled round after that 3rd red**. The two intervening rounds are observed and never bet.
* **Zero-Based Startup**: Watching always begins from zero; pre-existing history pills are never counted.
* **Pre-Flight Lag & Motion Sentinel**: Uses real-time `requestAnimationFrame` delta tracking to hold execution whenever the Crash curve/countdown stutters.
* **Emergency Abort**: Automatically clicks "Cancel" on a queued order if lag strikes or the trade is cancelled before the round starts.

---

## 2. Immutable Operational Rules

| Rule | Specification | Guardrail Enforcement |
| :--- | :--- | :--- |
| **Auto Cash Out** | **`1.02×`** | Hardcoded. Never increased for "extra profit" or reduced below 1.02x. |
| **Stake Allocation** | **100% All-In Compounding (Just-In-Time)** | Amount input is strictly zeroed (`0`) during hunting, populated with 100% balance when the commit is armed, and wiped back to `0` immediately upon settlement. |
| **Red Definition** | **`< 2.00×`** | Colour split as displayed on BC.Game. |
| **Trigger** | **3 consecutive reds** | One trigger per run; a green resets the counter. |
| **Commit Point** | **3rd settled round after the 3rd red** | Two intervening rounds are observed, never bet. |
| **Cadence** | **24/7 Continuous Hunting** | No hourly cap or idle window; every matured trigger's commit round gets its chance to place an order. |
| **Startup / Missing Data** | **Zero-based, skip-on-ambiguity** | Watching begins from zero on every injection. An unreadable commit round aborts the trade and waits for a fresh trigger. |
| **Lag & Motion Sentinel** | **Real-Time Frame Rate Monitor** | Tracks frame deltas via `requestAnimationFrame`. If $\Delta t > 200\text{ms}$, flags lag and holds orders. Clears after clean flight. |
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
    Hunt["Phase: HUNTING (from zero)<br/>count consecutive reds"] --> Check{"New settled round"}
    Check -- "Green (>= 2.00x)" --> Reset["Red run reset to 0"] --> Hunt
    Check -- "Red, run < 3" --> Hunt
    Check -- "Red, run reaches 3" --> Count["TRIGGER: 3 consecutive reds<br/>commit in 3 rounds (2 observed)"]

    Count --> Intervene{"Each of the next 2 rounds"}
    Intervene -- "rounds 1 and 2" --> Intervene
    Intervene -- "after round 2 settles" --> LagCheck{"Lag Sentinel<br/>Smooth frame rate?"}

    LagCheck -- "Lag spike / stutter" --> LagHold["HOLD (LAG DETECTED)<br/>stake = 0 until clean flight"] --> LagCheck
    LagCheck -- "Smooth flight" --> QueueBet["COMMIT THE 3RD ROUND AFTER<br/>100% All-In @ 1.02x"]

    QueueBet --> CountdownWindow{"Countdown window"}
    CountdownWindow -- "Lag spike" --> Abort["EMERGENCY CANCEL<br/>click Cancel, zero stake"] --> Hunt
    CountdownWindow -- "Unreadable round / trade cancelled" --> Abort
    CountdownWindow -- "No placement within 8s" --> Abort
    CountdownWindow -- "Round launches cleanly" --> Flight["Round in flight<br/>waiting for 1.02x cash out"]

    Flight -- ">= 1.02x" --> Win["WIN (+2%)<br/>back to watching"] --> Hunt
    Flight -- "< 1.02x" --> Loss["LOSS<br/>back to watching"] --> Hunt
```

---

## 5. In-Page Zero-Token Operations & Disaster Recovery

* **Zero Token Burn**: The engine operates purely inside the Chromium DOM via `setInterval` and `requestAnimationFrame`. No background LLM tool polling loops.
* **Disaster Recovery**:
  1. Open BC.Game Crash tab: `https://bc.game/game/crash`.
  2. Inject `crash-agent/src/in-page-engine.js` via `preview_evaluate`.
  3. Confirm `#__crash_bot_panel` mounts and displays `3 REDS -> COMMIT 3RD ROUND AFTER (1.02x)` and `24/7 HUNTING`.
