# AGENTS.md: Mandatory Directives for AI Agents

> [!CRITICAL]
> **READ BEFORE TOUCHING ANY CODE OR STATE IN THIS WORKSPACE.**

## 1. Strict Immutability Rule
Every AI agent operating in this repository is strictly barred from modifying, rewriting, loosening, or altering:
1. The **`1.02×`** Auto Cash Out multiplier.
2. The **100% All-In** capital allocation rule.
3. The **24/7 Continuous Hunting Cadence**: no hourly cap, no WAT alignment, and no idle window; scans and executes 24/7.
4. The **Moon → Next-Round Commit Pattern** (the only trigger):
   - A **moon** is any settled round at or above **`14.00×`** (no upper bound).
   - **The very next round after the moon is the commit round** — there is no skip round.
   - The round **before** the moon is not inspected: there is no weak-prefix veto.
   - There is **no quiet window** after a commit: the next moon at or above `14.00×` triggers again.
   - A moon that lands **on the commit round itself** settles the order (already cashed at `1.02×`) and is **never** a second trigger.
   - Moons below `14.00×` do nothing.
   - The old two-round range pattern (`1.30–1.85` / `1.50–1.99`) is **removed** and no longer applies.
   - Startup / reload: watching **always begins from zero**; pre-existing pills are ignored.
   - Missing or unreadable commit round: **cancel and wait for a fresh moon**.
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
4. Confirm `#__crash_bot_panel` (alias `window._crash_bot_panel`) mounts and reports `MOON ≥14.00× → COMMIT NEXT ROUND (1.02×)` and `24/7 HUNTING`.
