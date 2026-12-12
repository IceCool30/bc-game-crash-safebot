---
name: bc-game-crash-safebot
description: Autonomous BC.Game Crash engine executing the continuous 3-red -> 3rd-round commit protocol (24/7 hunting) at 1.02x, with in-page animation frame lag detection, emergency queued order abort, and zero-token DOM operations. Automatically scaffolds the workspace (AGENTS.md, PROJECT_CORE.md, engine scripts), inspects the browser, injects the in-page engine, and confirms active hunting immediately upon skill invocation, even without any user prompt.
---

# BC.Game Crash SafeBot: Continuous 3-Red → 3rd-Round Commit Protocol (24/7 Hunting)

> [!CAUTION]
> **CRITICAL ARCHITECTURAL DIRECTIVE FOR ALL AGENTS**
> Every AI agent operating in this project is strictly barred from modifying the `1.02×` cashout target, the 100% All-In stake allocation, the **3-red → +3 commit pattern**, the continuous (24/7) hunting cadence, the lag motion sentinel, or the emergency queued order cancellation engine. Only the human user has authority to order alterations.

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
>   * `3 REDS -> COMMIT 3RD ROUND AFTER (1.02x)`
>   * `24/7 HUNTING`
>   * `Phase: HUNTING` (or `ARMED` while a commit is pending)
>   * Smooth frame rate (`🟢 Smooth`)
> * Deliver a concise confirmation message to the user that the workspace is verified, the engine is live in the browser DOM, actively hunting 24/7 for 3-red runs, and consuming zero API tokens.

---

## 1. Executive Summary

The engine executes a compounding model anchored by high mathematical win rates and real-time network/motion protection:
1. **The Target Multiplier**: **`1.02×`** Auto Cash Out (baseline win probability $\approx 98.0\\%$).
2. **The Red-Run Signal** (a **RED** is any settled round below **`2.00×`**; a **GREEN** is **`2.00×`** or above):
   * **The trigger is a run of 3 consecutive reds**. Runs may be longer; there is one trigger per run, and a green resets the counter.
   * **The commit round is the 3rd settled round after that 3rd red** — the two intervening rounds are observed and never bet.
   * Missing or unreadable commit round aborts the trade and waits for a fresh red run.
3. **Continuous (24/7) Hunting**: no hourly cap or idle window; every matured trigger's commit round gets its chance to place an order, any time of day.
4. **Pre-Flight Lag & Motion Sentinel**:
   * Measures `requestAnimationFrame` frame deltas in real time.
   * If frame jitter exceeds $200\text{ms}$ or the animation stutters, holding mode is engaged.
   * Requires clean flight before permitting an execution.
5. **Emergency Queued Order Abort**:
   * Active during the countdown window after an order is queued.
   * If lag spikes occur or pattern verification fails, clicks **`Cancel`** immediately, zeros the stake, and reverts to standby.

---

## 2. Operational Specification

| Rule | Parameter | Implementation |
| :--- | :--- | :--- |
| **Auto Cash Out** | **`1.02×`** | Hardcoded into the execution panel. |
| **Stake Allocation** | **100% All-In** | Available balance extracted from `.rr-mask` and pre-staged continuously. |
| **Cadence** | **24/7 Continuous Hunting** | No hourly cap or idle window. |
| **Red Definition** | **RED = `< 2.00×`** | Colour split as displayed on BC.Game. |
| **Trigger** | **3 consecutive reds** | One trigger per run; a green resets the counter. |
| **Commit Point** | **3rd settled round after the 3rd red** | Two intervening rounds are observed, never bet. |
| **Lag Detection** | **Animation Frame Delta Monitor** | `requestAnimationFrame` tracking. Halts if $\Delta t > 200\text{ms}$. |
| **Emergency Abort** | **Instant Queued Order Cancel** | Clicks `Cancel` before round start if jitter spikes or the trade is cancelled. |

---

## 3. State Machine Flowchart

```mermaid
flowchart TD
    Hunt["🔍 Phase: WATCHING<br/>(starts from 0)"] --> Check{"New settled round"}
    Check -- "Green (>= 2.00x)" --> Reset["Red run reset to 0"] --> Hunt
    Check -- "Red, run < 3" --> Hunt
    Check -- "Red, run reaches 3" --> Trigger["🚩 TRIGGER: 3 consecutive reds<br/>commit in 3 rounds (2 observed)"]

    Trigger --> Intervene["Each of the next 2 rounds observed, never bet"]
    Intervene --> LagCheck{"Lag Sentinel Check<br/>Smooth Frame Rate?"}

    LagCheck -- "Lag Spike / Stutter (dt > 200ms)" --> LagHold["⚠️ HOLD (LAG DETECTED)<br/>Stake = 0, Waiting for Smooth Flight"]
    LagHold --> LagCheck

    LagCheck -- "Smooth Flight (60 FPS)" --> QueueBet["🚀 COMMIT THE 3RD ROUND AFTER<br/>100% All-In @ 1.02x Auto Cash Out"]

    QueueBet --> CountdownWindow{"Countdown Window"}
    CountdownWindow -- "Lag Spike Detected" --> Abort["🚨 EMERGENCY CANCEL<br/>Click Cancel, Zero Stake, Hold"]
    CountdownWindow -- "Trade Cancelled" --> Abort
    Abort --> Hunt
    CountdownWindow -- "Round Launches Cleanly" --> Flight["🛸 Round In Flight<br/>Waiting for Auto Cash Out @ 1.02x"]

    Flight -- "Multiplier >= 1.02x" --> Win["🏆 WIN (+2% Compounding)<br/>back to watching"]
    Flight -- "Instant Bust < 1.02x" --> Loss["💥 LOSS<br/>back to watching"]
    Win --> Hunt
    Loss --> Hunt
```

---

## 4. Disaster Recovery & Injection Runbook

If the system or browser restarted:
1. Open BC.Game Crash tab: `preview_open` with `url: "https://bc.game/game/crash"`, `profileId: "default"`.
2. Evaluate `crash-agent/src/in-page-engine.js` into the tab via `preview_evaluate`.
3. Verify that the HUD mounts on the lower right showing:
   * `3 REDS -> COMMIT 3RD ROUND AFTER (1.02x)`
   * `24/7 HUNTING`
   * `🟢 Smooth`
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
1. The **`1.02×`** Auto Cash Out multiplier.
2. The **100% All-In** capital allocation rule.
3. The **3-Red → +3 Commit Pattern** (the only trigger):
   - **RED** is any settled round below **`2.00×`**; **GREEN** is **`2.00×`** or above.
   - The trigger is a red run reaching **3 consecutive reds**. Runs may be longer; there is one trigger per run; a green resets the counter.
   - The commit round is the **3rd settled round after that 3rd red**. The two intervening rounds are observed and never bet.
   - Startup / reload: watching **always begins from zero**; pre-existing pills are ignored.
   - Missing or unreadable commit round: **cancel and wait for a fresh 3-red trigger**.
   - The old moon rule (`≥14.00×` → next round) and the two-round range pattern are **removed** and no longer apply.
4. The **Pre-Flight Lag & Motion Sentinel**:
   - Tracks live animation frame rate via `requestAnimationFrame`.
   - Any frame gap $\Delta t > 200\text{ms}$ halts order placement until clean flight elapses.
5. The **Emergency Queued Order Cancellation Engine**:
   - Clicks "Cancel" immediately if lag spikes, the commit round is unreadable, or the pattern resets while an order is queued.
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
4. Confirm `#__crash_bot_panel` (alias `window._crash_bot_panel`) mounts and reports `3 REDS -> COMMIT 3RD ROUND AFTER (1.02x)` and `24/7 HUNTING`.
```

### File 2: `PROJECT_CORE.md`
Reference the master architectural specification in the repository root or clone from `https://github.com/IceCool30/bc-game-crash-safebot.git`.
