# AGENTS.md: Mandatory Directives for AI Agents

> [!CRITICAL]
> **READ BEFORE TOUCHING ANY CODE OR STATE IN THIS WORKSPACE.**

## 1. Strict Immutability Rule
Every AI agent operating in this repository is strictly barred from modifying, rewriting, loosening, or altering:
1. The **`1.05×`** Auto Cash Out multiplier.
2. The **100% All-In** capital allocation rule.
3. The **Continuous Active Hunting** cadence (no hourly throttle; scans and executes 24/7).
4. The **4+ Red ➔ Green/Moon Pair Trigger Pattern**:
   - Track **consecutive Red rounds** (`1.00× – 1.99×`). Rounds before the streak do not matter. Arming cannot begin before **4** consecutive reds.
   - After the 4+ red streak, arming requires **two consecutive non-red rounds** in this exact set:
     - **Green ➔ Green** — arm
     - **Green ➔ Moon** — arm
     - **Moon ➔ Green** — arm
     - **Moon ➔ Moon** — **do not arm**; reset and hunt for a fresh 4+ red streak
   - A lone non-red that has no qualifying partner does **not** reset the streak: it is counted into the ongoing streak and tracking continues until a qualifying pair appears.
   - Commit on the round **immediately after** the qualifying pair's second round.
   - A **Moon above `99.00×`** aborts and resets wherever it appears — alone, or as either half of a pair — and the following would-be commit round is skipped entirely.
   - Startup / reload: tracking **always begins from zero**; pre-existing pills are ignored.
   - Missing or unreadable round data between the trigger and the commit round: **skip and wait for a fresh pattern**.
5. The **Pre-Flight Lag & Motion Sentinel**:
   - Tracks live animation frame rate via `requestAnimationFrame`.
   - Any frame gap $\Delta t > 200\text{ms}$ halts order placement until 3 seconds of clean flight elapse.
6. The **Emergency Queued Order Cancellation Engine**:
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
4. Confirm `#__crash_bot_panel` (alias `window._crash_bot_panel`) mounts and reports `4+ RED -> GREEN/MOON PAIR (1.05×)` and `CONTINUOUS`.
