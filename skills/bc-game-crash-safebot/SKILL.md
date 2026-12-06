---
name: bc-game-crash-safebot
description: Autonomous BC.Game Crash engine executing the 24/7 1.30x-1.85x -> R2 (>R1, 1.50x-10.00x) 1.05x trigger protocol with in-page animation frame lag detection, emergency queued order abort, and zero-token DOM operations. Automatically scaffolds the workspace (AGENTS.md, PROJECT_CORE.md, engine scripts), inspects the browser, injects the in-page engine, and confirms active hunting immediately upon skill invocation, even without any user prompt.
---

# BC.Game Crash SafeBot: 24/7 Two-Round Range Trigger Protocol

> [!CAUTION]
> **CRITICAL ARCHITECTURAL DIRECTIVE FOR ALL AGENTS**
> Every AI agent operating in this project is strictly barred from modifying the `1.05×` cashout target, the 100% All-In stake allocation, the `1.30x-1.85x -> R2 (>R1, 1.50x-10.00x)` trigger pattern, the 24/7 cadence, the lag motion sentinel, or the emergency queued order cancellation engine. Only the human user has authority to order alterations.

---

## ⚡ Immediate Autonomous Action Directive

> [!IMPORTANT]
> **TRIGGER-AND-EXECUTE BEHAVIOR (NO PROMPT REQUIRED):**
> When this skill is invoked—whether accompanied by a user prompt or sent as a blank/standalone skill invocation—the AI agent must NOT pause to ask questions, explain background theory, or wait for further input.
> 
> The agent must **immediately and autonomously execute the complete setup and activation workflow**:
> 
> ### Step 0: Workspace Scaffolding & Health Check
> Before opening the browser, check if the active workspace is equipped with the core specification and engine files:
> 1. Check if [`AGENTS.md`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/AGENTS.md), [`PROJECT_CORE.md`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/PROJECT_CORE.md), and [`crash-agent/src/in-page-engine.js`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/crash-agent/src/in-page-engine.js) exist in the current working directory.
> 2. **If missing (e.g. empty or new workspace)**:
>    * **Primary Method (Git Clone)**: Run:
>      ```bash
>      git clone https://github.com/IceCool30/bc-game-crash-safebot.git .
>      ```
>    * **Fallback Method (Direct Scaffolding from Skill)**:
>      * Copy [`scripts/in-page-engine.js`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/skills/bc-game-crash-safebot/scripts/in-page-engine.js) into `crash-agent/src/in-page-engine.js`.
>      * Write [`AGENTS.md`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/AGENTS.md) and [`PROJECT_CORE.md`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/PROJECT_CORE.md) using Section 5 below.
> 
> ### Step 1: Inspect / Open Browser Tab
> * Call `preview_status` to inspect current browser tabs.
> * If no active tab is open to `https://bc.game/game/crash`, call `preview_open` with `url: "https://bc.game/game/crash"`, `profileId: "default"`.
> 
> ### Step 2: Inject the Autonomous In-Page Engine
> * Read the engine script: [`crash-agent/src/in-page-engine.js`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/crash-agent/src/in-page-engine.js) (or [`scripts/in-page-engine.js`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/skills/bc-game-crash-safebot/scripts/in-page-engine.js)).
> * Evaluate the full script into the BC.Game Crash page using `preview_evaluate`.
> 
> ### Step 3: Verify and Confirm Active Hunting
> * Call `preview_evaluate` with expression `document.getElementById('__crash_bot_panel')?.innerText` to verify that the floating HUD card mounted.
> * Verify that the HUD confirms:
>   * `1.30-1.85 -> 1.50-10.00 (1.05×)`
>   * `24/7 HUNTING`
>   * `Phase: HUNTING`
>   * Smooth frame rate (`🟢 Smooth`)
> * Deliver a concise confirmation message to the user that the workspace is verified, the engine is live in the browser DOM, actively hunting 24/7, and consuming zero API tokens.

---

## 1. Executive Summary

The engine executes an aggressive compounding model anchored by high mathematical win rates and real-time network/motion protection:
1. **The Target Multiplier**: **`1.05×`** Auto Cash Out (baseline win probability $\approx 94.29\\%$).
2. **The Trigger Pattern (2-Round Sequence)**:
   * **Round 1**: Any settled round in the inclusive range **`1.30× – 1.85×`**.
   * **Round 2**: Immediately following Round 1, it must be **strictly higher than Round 1** (`> Round 1`) AND within **`1.50× – 10.00×`** (inclusive).
   * **Chained Round 1**: If Round 2 fails `> Round 1` but is itself in **`1.30× – 1.85×`**, Round 2 immediately becomes the new Round 1; otherwise tracking resets.
   * Commit on the round **immediately after** Round 2 settles (Round 3).
   * A **Moon above `99.00×`** aborts and resets wherever it appears; the would-be commit round is skipped.
   * Tracking always starts from zero; unreadable rounds abort the pattern.
3. **24/7 Continuous Hunting**: Scans and executes continuously 24/7 with no hourly cap or idle window.
4. **Pre-Flight Lag & Motion Sentinel**:
   * Measures `requestAnimationFrame` frame deltas in real time.
   * If frame jitter exceeds $200\text{ms}$ or the animation stutters, holding mode is engaged.
   * Requires 3 continuous seconds of smooth 60 FPS animation before permitting an execution.
5. **Emergency Queued Order Abort**:
   * Active during the 6-second countdown window after an order is queued.
   * If lag spikes occur or pattern verification fails, clicks **`Cancel`** immediately, zeros the stake, and reverts to standby.

---

## 2. Operational Specification

| Rule | Parameter | Implementation |
| :--- | :--- | :--- |
| **Auto Cash Out** | **`1.05×`** | Hardcoded into the execution panel. |
| **Stake Allocation** | **100% All-In** | Available balance extracted from `.rr-mask` and pre-staged continuously. |
| **Cadence** | **24/7 Continuous Hunting** | Scans and executes 24/7 with no hourly cap or idle window. |
| **Pattern Setup** | **R1 `1.30× – 1.85×` ➔ R2 `> R1` & `1.50× – 10.00×`** | Two-round sequence; chained R1 if R2 fails `> R1` but is in `1.30× – 1.85×`. |
| **Super-Moon Abort** | **Moon > `99.00×`** | Aborts and resets anywhere; would-be commit skipped. |
| **Execution Point** | **Immediate Next Round (Round 3)** | Clicks `Next Round` / primary action button right after Round 2 settles. |
| **Lag Detection** | **Animation Frame Delta Monitor** | `requestAnimationFrame` tracking. Halts if $\Delta t > 200\text{ms}$. |
| **Emergency Abort** | **Instant Queued Order Cancel** | Clicks `Cancel` before round start if jitter spikes or pattern invalidates. |

---

## 3. State Machine Flowchart

```mermaid
flowchart TD
    Hour["⏰ HH:00:00 WAT<br/>due = 1 + carried"] --> Hunt["🔍 Phase: HUNTING<br/>starts from 0"]
    Hunt --> Check{"New settled round"}
    Check -- "Due commits placed" --> Idle["💤 IDLE until next hour"]
    Idle --> Hour
    
    Check -- "Red 1.20x-1.29x" --> LagCheck{"Lag Sentinel Check<br/>Smooth Frame Rate for 3s?"}
    Check -- "Any other value" --> Hunt
    Check -- "Moon > 99.00x" --> Skip["ABORT: SKIP commit, reset to 0"] --> Hunt
    
    LagCheck -- "Lag Spike / Stutter (dt > 200ms)" --> LagHold["⚠️ HOLD (LAG DETECTED)<br/>Stake = 0, Waiting for Smooth Flight"]
    LagHold --> LagCheck
    
    LagCheck -- "Smooth Flight (60 FPS)" --> QueueBet["🚀 QUEUE ORDER (Next Round)<br/>100% All-In @ 1.05x Auto Cash Out"]
    
    QueueBet --> CountdownWindow{"Countdown Window (6.0s ➔ 0.0s)"}
    
    CountdownWindow -- "Lag Spike Detected" --> Abort["🚨 EMERGENCY CANCEL<br/>Click Cancel, Zero Stake, Hold"]
    CountdownWindow -- "Pattern Invalidated" --> Abort
    Abort --> Hunt
    
    CountdownWindow -- "Round Launches Cleanly" --> Flight["🛸 Round In Flight<br/>Waiting for Auto Cash Out @ 1.05x"]
    
    Flight -- "Multiplier >= 1.05x" --> Win["🏆 WIN (+5% Compounding)<br/>Balance Updated, Return to Hunting"]
    Flight -- "Instant Bust < 1.05x" --> Loss["💥 LOSS<br/>Audit Logged, Return to Hunting"]
    
    Win --> Hunt
    Loss --> Hunt
```

---

## 4. Disaster Recovery & Injection Runbook

If the system or browser restarted:
1. Open BC.Game Crash tab: `preview_open` with `url: "https://bc.game/game/crash"`, `profileId: "default"`.
2. Evaluate `crash-agent/src/in-page-engine.js` into the tab via `preview_evaluate`.
3. Verify that the HUD mounts on the lower right showing:
   * `1.30-1.85 -> 1.50-10.00 (1.05×)`
   * `24/7 HUNTING`
   * `🟢 Smooth (60 FPS)`
   * `Phase: HUNTING`

---

## 5. Automated Workspace Scaffolding Templates

If setting up in a fresh workspace without internet access to clone the GitHub repository, create the following core files:

### File 1: `AGENTS.md`
```markdown
# AGENTS.md: Mandatory Directives for AI Agents

> [!CRITICAL]
> **READ BEFORE TOUCHING ANY CODE OR STATE IN THIS WORKSPACE.**

## 1. Strict Immutability Rule
Every AI agent operating in this repository is strictly barred from modifying, rewriting, loosening, or altering:
1. The **`1.05×`** Auto Cash Out multiplier.
2. The **100% All-In** capital allocation rule.
3. The **Hourly WAT Cadence**: 1 commit per hour at `HH:00:00` WAT. Hunt, commit on the `1.20×–1.29×` trigger, then idle. Missed or partial commits carry forward without cap (1 missed → 2 due, 2 missed → 3 due).
4. The **1.20× – 1.29× Red Range Trigger Pattern**:
   - Any settled round in the inclusive range `1.20× – 1.29×` arms the bot. `1.30×` and above do not trigger.
   - No streak, pair, or surrounding rounds are required — every occurrence arms independently.
   - Commit on the round immediately following the triggering round.
   - A Moon above `99.00×` aborts and resets anywhere; the would-be commit is skipped.
   - Tracking begins from zero on every injection; unreadable rounds cause a skip and a fresh trigger.
5. The **Pre-Flight Lag & Motion Sentinel**:
   - Tracks live animation frame rate via `requestAnimationFrame`.
   - Any frame gap $\Delta t > 200\text{ms}$ halts order placement until 3 seconds of clean flight elapse.
6. The **Emergency Queued Order Cancellation Engine**:
   - Clicks "Cancel" immediately if lag spikes or pattern invalidation occurs while an order is queued.
   - Resets stake to 0 for absolute capital safety.

**AN AGENT HAS ZERO AUTHORITY TO CHANGE THESE RULES UNLESS THE HUMAN USER SPECIFICALLY AND UNAMBIGUOUSLY ORDERS AN EXACT MODIFICATION.**

## 2. In-Page Zero-Token Operations
* The active engine runs in the Chromium DOM (`window.__crash_bot_interval` and `window.__crash_bot_raf`).
* **Never** run continuous polling loops or sleep intervals using tool calls in chat. Doing so burns user API credits without purpose.
* Inspect state using single-shot `preview_evaluate` calls only when answering direct user questions or verifying system health.

## 3. Disaster Recovery
If the server or system restarted:
1. Check tab with `preview_status`.
2. Open BC.Game Crash tab: `https://bc.game/game/crash`.
3. Evaluate `crash-agent/src/in-page-engine.js` into active tab.
4. Confirm `#__crash_bot_panel` mounts and reports `1.20x-1.29x RED TRIGGER (1.05×)` and `HOURLY WAT`.
```

### File 2: `PROJECT_CORE.md`
Reference the master architectural specification in the repository root or clone from `https://github.com/IceCool30/bc-game-crash-safebot.git`.
