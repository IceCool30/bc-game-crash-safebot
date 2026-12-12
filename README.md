# BC.Game Crash SafeBot (Continuous 3-Red → 3rd-Round Commit Protocol, 24/7 Hunting)

An autonomous, client-side browser automation engine for BC.Game Crash executing an ultra-conservative **`1.02×`** compounding protocol, continuous 24/7 hunting (no hourly cap), real-time animation-frame lag detection, and emergency fail-safe aborts.

> [!NOTE]
> **No Developer Tools or Coding Experience Needed.**
> This engine runs 100% inside your standard web browser (Chrome, Brave, Edge, etc.) as standalone JavaScript. You do not need to install Node.js, Python, or external dependencies to run it.

---

## 📖 How It Works

* **The Cashout Target**: Hardcoded to **`1.02×`** Auto Cash Out (~98.0% baseline statistical win probability).
* **The Red-Run Signal**: A **RED** is any settled round below **`2.00×`**; a **GREEN** is **`2.00×`** or above.
  * The trigger is a run of **3 consecutive reds**. Runs may be longer; there is one trigger per run, and a green resets the counter.
  * The commit round is the **3rd settled round after that 3rd red**. The two intervening rounds are observed and never bet.
* **Continuous (24/7) Hunting**: No hourly cap or idle window; after a commit settles the bot keeps watching and can commit again on the next trigger's commit round, any time of day.
* **Capital Compounding**: 100% All-In of the liquid active balance detected on screen.
* **Pre-Flight Lag & Motion Sentinel**:
  * Continuously measures browser frame rates via `requestAnimationFrame`.
  * If a frame drop or animation stutter exceeds `200ms`, execution is immediately locked until the game runs smoothly for at least 3 seconds.
* **Emergency Order Abort**:
  * If an order is queued during the countdown window and a lag spike occurs, the bot automatically clicks **`Cancel`** and zeroes the stake.
* **On startup, watching always begins from zero** — existing history is ignored.

---

## 🚀 Beginner's Manual Setup Guide (No Technical Skills Required)

Follow either of the two methods below to run the bot on any computer.

### Method 1: The Quick Console Method (Zero Installation — 30 Seconds)

This is the fastest way to run the bot without installing anything.

1. **Open BC.Game Crash**:
   * Open your browser (Google Chrome, Brave, Edge, etc. recommended).
   * Go to [https://bc.game/game/crash](https://bc.game/game/crash) and log in.
2. **Open the Developer Console**:
   * **Windows / Linux**: Press `F12` (or press `Ctrl + Shift + I`).
   * **Mac**: Press `Cmd + Option + I`.
   * A side panel or bottom panel will open. Click on the **Console** tab at the top of that panel.
3. **Allow Pasting (If prompted by Chrome)**: If you see a warning saying *"Warning: Don't paste code that you don't understand..."*, simply type:
   ```text
   allow pasting
   ```
   and press `Enter`.
4. **Copy the Bot Code**:
   * Open the engine script: [`crash-agent/src/in-page-engine.js`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/crash-agent/src/in-page-engine.js) (or view it on GitHub).
   * Copy the entire code (select all and copy: `Ctrl + A`, `Ctrl + C`).
5. **Paste and Run**:
   * Click inside the Console, paste the code (`Ctrl + V`, `Cmd + V`), and press **`Enter`**.
6. **Verify It Is Running**:
   * Look at the bottom-right corner of your browser screen.
   * You will see a dark floating HUD card titled:
     ```text
     3 REDS -> COMMIT 3RD ROUND AFTER (1.02x)        24/7 HUNTING
     ```
   * As long as this HUD is visible, the bot is actively scanning for 3-red runs (24/7 hunting).

### Method 2: Automatic 1-Click Launch with Tampermonkey (Permanent)

If you do not want to open the console and paste code every time, you can have it load automatically whenever you visit the Crash page.

1. **Install a Userscript Manager**: Install the free [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.net).
2. **Create a New Script**: Click the Tampermonkey icon in your browser toolbar and click **Create a new script...**.
3. **Paste the Script**: Replace whatever template text appears with the following header:
   ```javascript
   // ==UserScript==
   // @name         BC.Game Crash SafeBot (3 REDS -> Commit 3rd Round After @ 1.02x)
   // @namespace    https://bc.game/
   // @version      2.0
   // @description  Continuous 3-red -> 3rd-round commit SafeBot for BC.Game Crash at 1.02x
   // @match        https://bc.game/game/crash*
   // @grant        none
   // ==/UserScript==
   ```
4. **Save**: Click **File** ➔ **Save** (or press `Ctrl + S`).
5. **Done**: Visit [https://bc.game/game/crash](https://bc.game/game/crash). The SafeBot HUD will now automatically appear in the bottom-right corner every time.

---

## 🖥️ Understanding the On-Screen HUD

When the bot is running, the on-screen dashboard provides live feedback:

| HUD Section | What It Displays | What It Means |
| :--- | :--- | :--- |
| **Header** | `3 REDS -> COMMIT 3RD ROUND AFTER (1.02x)` | The active strategy: a run of 3 reds triggers a commit on the 3rd round after the 3rd red. |
| **Cadence** | `24/7 HUNTING` | Continuous hunting with no hourly cap or idle window. |
| **Red Run** | Red progress dots (`0/3 red`), countdown to the commit round | Tracks consecutive reds and the rounds remaining until the commit round. |
| **Capital & Pre-stage** | Current detected balance (`100%`) and `Auto Cash: 1.02x` | The amount staged into the capital input; the all-in stake is staged only when a commit is armed. |
| **Lag Sentinel** | `OK Smooth (Ns clean flight)` / `WARN LAG DETECTED (Holding Order)` | Frame jitter status; orders are held until clean flight elapses. |
| **Phase** | `HUNTING` / `ARMED` / `QUEUED` / `LAG_HOLD` | Current operational state. |

---

## ❓ Frequently Asked Questions (FAQ)

### Can I test this with play/demo money?
Yes. The script interacts with whatever currency mode is currently active on your BC.Game screen. Switch your wallet to demo/fun play mode before pasting the script if you wish to observe it risk-free.

### Why did the bot cancel my queued order during countdown?
The built-in **Lag & Motion Sentinel** protects your capital. If your internet stutters, the browser drops frames, or the site delays during the countdown, the bot triggers an **Emergency Abort** by clicking `Cancel` so you are not trapped in a desynchronized round.

### How do I stop or reset the bot?
Just reload the tab (`F5` or `Ctrl + R`). Because the script lives only in temporary browser memory, refreshing the page clears it instantly.

---

## 📂 Project Architecture

* [`crash-agent/src/in-page-engine.js`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/crash-agent/src/in-page-engine.js): The self-contained browser DOM engine.
* [`PROJECT_CORE.md`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/PROJECT_CORE.md): Master technical specifications and architecture.
* [`AGENTS.md`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/AGENTS.md): AI agent immutability contract and policy guidelines.
* [`skills/bc-game-crash-safebot/SKILL.md`](file:///C:/Users/john.bisong/.t3/scratch/2026-11-22-is-it-possible-um-agent-0c738edb/skills/bc-game-crash-safebot/SKILL.md): System operational skill definition.
