# AGENTS.md: Mandatory Directives for AI Agents

> [!CRITICAL]
> **READ BEFORE TOUCHING ANY CODE OR STATE IN THIS WORKSPACE.**

## 1. Strict Immutability Rule
Every AI agent operating in this repository is strictly barred from modifying, rewriting, loosening, or altering:
1. The **`1.05×`** Auto Cash Out multiplier.
2. The **100% All-In** capital allocation rule.
3. The **24/7 Continuous Hunting Cadence**: no hourly cap, no WAT alignment, and no idle window; scans and executes 24/7.
4. The **Moon Skip-Commit Pattern** (the only trigger):
   - A **moon** is any settled round at or above **`10.00×`** (no upper bound).
   - **M1 — Trusted moon**: the moon settles and the round immediately before it was **above `1.10×`** → skip the next round, then **commit** on the round after that skip.
   - **M2 — Weak round before the moon**: the round immediately before the moon was **`1.10×` or below** → **no commit**; skip the next round **and** the would-be commit round, then resume watching on the round after that.
   - **M3 — Moon after a moon**: if the round immediately after a moon is itself a moon → **cancel the trade** and resume watching on the next round.
   - **M4 — Quiet window after a commit**: after a commit round, the next **3 rounds** are quiet — any moon in them is ignored — and watching resumes on the 4th round. A moon that lands on the commit round itself is **never** a trigger.
   - The old two-round range pattern (`1.30–1.85` / `1.50–1.99`) is **removed** and no longer applies.
   - Startup / reload: watching **always begins from zero**; pre-existing pills are ignored.
   - Missing or unreadable round data between the moon and the commit round: **skip and wait for a fresh moon**.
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
4. Confirm `#__crash_bot_panel` (alias `window._crash_bot_panel`) mounts and reports `MOON ≥10.00× → SKIP → COMMIT (1.05×)` and `24/7 HUNTING`.
