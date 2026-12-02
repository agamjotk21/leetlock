# LeetLock

A Chrome extension that covers the sites you pick with a full-screen lock. You only get in by solving a coding problem.

## Features
- **Lock any site or part of one.** `reddit.com` blocks the whole site and its subdomains. `youtube.com/shorts` blocks every URL starting with that path.
- **Solve to unlock.** One of 28 LeetCode-style problems from the NeetCode 150 (8 Easy, 18 Medium, 2 Hard), in JavaScript or Python. Pass every test and the site unlocks for 30 minutes (configurable), then locks again.
- **Always allow what's worth it.** Add `youtube.com/@alexhormozi` to Always allowed and that channel's page and videos stay open while the rest of YouTube is locked. Video pages are matched by reading the channel from the page. When YouTube is locked, the lock screen shows a button for each allowed channel so you can go straight there without solving.
- **Shorts and Reels are always blocked.** Opening one plays a kick-out animation and sends you to the home page, even while the site is unlocked.
- **Weakening your setup costs a solve.** Removing a blocked site, removing an always-blocked entry, adding an always-allowed entry, raising the unlock time, or clicking Unblock in the popup all open a problem first. Adding blocks is free.
- **Block now.** End an unlock early from the popup.
- **Type it yourself.** Paste, copy, cut and drag are disabled on the lock screen.
- **Editor.** Syntax highlighting, line numbers, auto-indent, and indent-aware Backspace. Cmd/Ctrl + Enter runs the tests.

## Install
1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick this folder.
4. Pin the extension. On a site you want blocked, open the popup and click **Block this site**, or add entries in **Settings**.

After changing the code, click reload on the extension in `chrome://extensions` and refresh open tabs.

## How it works
- `content.js` runs on every page. It matches the URL against your lists. Watching the URL catches YouTube's and Instagram's in-page navigation. It then covers the page with the lock screen or, for always-blocked paths, runs `kick.js` and redirects.
- `challenge.html` / `challenge.js` is the lock screen. It's a sandboxed extension page in an iframe.
  - JavaScript runs in a Web Worker with a 3s timeout.
  - Python runs in [Pyodide](https://pyodide.org) (loaded from cdn.jsdelivr.net) with a 5s timeout. Function names become snake_case (`twoSum` → `two_sum`).
  - On success it posts a message to the page that embeds it.
- `options.html` / `options.js` is Settings, including the check that removals need a solve. `popup.html` / `popup.js` is the toolbar popup.
- Settings live in `chrome.storage.sync`; unlock expiries live in `chrome.storage.local`.

## Add problems
Add an object to `PROBLEMS` in `problems.js` with:
- `fn`: the camelCase JS function name
- `starter`: the JS starter code (the Python starter is generated from it)
- `tests: [{ args, expected }]`
- `description` and `examples`

Set `sortResult: true` if answer order doesn't matter.

## Known limits
- You can still turn the extension off in `chrome://extensions`. Preventing that needs Chrome's enterprise policies (force-install via the Chrome Web Store, plus a macOS configuration profile).
- Extensions don't run in incognito by default, and other browsers aren't covered.
