# AGENTS.md: Mandatory Directives for AI Agents

> [!CRITICAL]
> **READ BEFORE TOUCHING ANY CODE OR STATE IN THIS WORKSPACE.**

## 1. Strict Immutability Rule
Every AI agent operating in this repository is strictly barred from modifying, rewriting, loosening, or altering:
1. The **`1.02×`** Auto Cash Out multiplier.
2. The **100% All-In** capital allocation rule.
3. The **3-Red → +3 Commit Pattern** (the only trigger):
   - **RED** is any settled round below **`2.00×`**; **GREEN** is **`2.00×`** or above.
   - The trigger is a red run reaching **3 consecutive reds**. Runs may be longer; there is **one trigger per run**; a green resets the counter.
   - The commit round is the **3rd settled round after that 3rd red**. The two intervening rounds are observed and **never bet**.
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

> Change log: 2026-12-10 — user ordered the switch from 24/7 moon-commit to the hourly 3-red → +3 commit protocol. Rules 3 and 4 above are the locked replacement.
> Change log: 2026-12-11 — user ordered removal of the hourly cap (24/7 hunting) and change of the auto cash out from 1.05× to 1.02×.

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
