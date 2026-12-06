# AGENTS.md: Mandatory Directives for AI Agents

> [!CRITICAL]
> **READ BEFORE TOUCHING ANY CODE OR STATE IN THIS WORKSPACE.**

## 1. Strict Immutability Rule
Every AI agent operating in this repository is strictly barred from modifying, rewriting, loosening, or altering:
1. The **`1.05×`** Auto Cash Out multiplier.
2. The **100% All-In** capital allocation rule.
3. The **24/7 Continuous Hunting Cadence**: no hourly cap, no WAT alignment, and no idle window; scans and executes 24/7.
4. The **Two-Round Range Trigger Pattern**:
   - **Round 1**: Any settled round in the inclusive range **`1.30×` through `1.85×`**.
   - **Round 2**: Immediately following Round 1, it must be **strictly higher than Round 1** (`> Round 1`) AND within **`1.50×` through `10.00×`** (inclusive).
   - **Chained Round 1**: If Round 2 fails `> Round 1` but is itself in **`1.30× – 1.85×`**, Round 2 immediately becomes the new Round 1; otherwise tracking resets.
   - Commit on the round **immediately after** Round 2 settles (Round 3).
   - A **Moon above `99.00×`** aborts and resets wherever it appears, and the following would-be commit round is skipped entirely.
   - Startup / reload: tracking **always begins from zero**; pre-existing pills are ignored.
   - Missing or unreadable round data between the trigger and the commit round: **skip and wait for a fresh trigger**.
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
4. Confirm `#__crash_bot_panel` (alias `window._crash_bot_panel`) mounts and reports `1.30-1.85 -> 1.50-10.00 (1.05×)` and `24/7 HUNTING`.
