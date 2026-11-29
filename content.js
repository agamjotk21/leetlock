// LeetLock content script: puts a full-screen lock over blocked sites.
(() => {
  if (window.top !== window) return;

  const OVERLAY_ID = "leetlock-overlay-root";
  let overlay = null;
  let frame = null;
  let guard = null;
  let relockTimer = null;
  let lockedSite = null;
  let kicking = false;
  const DEFAULT_ALWAYS_BLOCKED = ["youtube.com/shorts", "instagram.com/reel"];

  // An entry is a domain ("youtube.com") or a domain plus a path prefix ("youtube.com/shorts").
  // Domains also cover subdomains; a path blocks every URL whose path starts with it.
  const matches = (entry) => {
    const s = entry.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "");
    const slash = s.indexOf("/");
    const site = slash < 0 ? s : s.slice(0, slash);
    const prefix = slash < 0 ? "" : s.slice(slash).replace(/\/+$/, "");
    const host = location.hostname.toLowerCase().replace(/^www\./, "");
    if (!site || !(host === site || host.endsWith("." + site))) return false;
    return !prefix || location.pathname.toLowerCase().startsWith(prefix);
  };

  async function check() {
    const { sites = [], unlockMinutes = 30, language = "javascript", alwaysBlocked = DEFAULT_ALWAYS_BLOCKED } =
      await chrome.storage.sync.get(["sites", "unlockMinutes", "language", "alwaysBlocked"]);

    // Always-blocked paths (Shorts, Reels) can't be unlocked: send the tab to the site's home page.
    if (alwaysBlocked.some(matches)) {
      if (kicking) return;
      kicking = true;
      document.querySelectorAll("video,audio").forEach((m) => m.pause());
      const what = /short/.test(location.pathname) ? "Shorts" : /reel/.test(location.pathname) ? "Reels" : "this page";
      const go = () => location.replace(location.origin + "/");
      // Wait for <body> so there's a page to kick.
      if (document.body) leetlockKick(`No ${what} for you.`, go);
      else document.addEventListener("DOMContentLoaded", () => leetlockKick(`No ${what} for you.`, go), { once: true });
      return;
    }

    const hits = sites.filter(matches);
    if (!hits.length) return unlock();

    const { unlocks = {} } = await chrome.storage.local.get("unlocks");
    const stillLocked = hits.find((s) => !((unlocks[s] || 0) > Date.now()));
    if (!stillLocked) {
      unlock();
      const soonest = Math.min(...hits.map((s) => unlocks[s]));
      clearTimeout(relockTimer);
      relockTimer = setTimeout(check, soonest - Date.now() + 50);
      return;
    }
    lock(stillLocked, unlockMinutes, language);
  }

  function lock(site, unlockMinutes, language) {
    lockedSite = site;
    if (overlay && document.documentElement.contains(overlay)) return;

    overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.setAttribute(
      "style",
      [
        "position:fixed", "inset:0", "z-index:2147483647", "background:#0b0d12",
        "display:block", "margin:0", "padding:0", "border:0", "width:100vw", "height:100vh",
      ].map((s) => s + " !important").join(";")
    );

    frame = document.createElement("iframe");
    const params = new URLSearchParams({ site, minutes: String(unlockMinutes), lang: language });
    frame.src = chrome.runtime.getURL("challenge.html") + "#" + params.toString();
    frame.setAttribute("style", "width:100%;height:100%;border:0;display:block;");
    overlay.appendChild(frame);

    const attach = () => {
      (document.body || document.documentElement).appendChild(overlay);
      document.documentElement.style.setProperty("overflow", "hidden", "important");
    };
    attach();
    if (!document.body) document.addEventListener("DOMContentLoaded", attach, { once: true });

    // If the page tries to remove or hide the overlay, put it back.
    guard = new MutationObserver(() => {
      if (overlay && !document.documentElement.contains(overlay)) attach();
    });
    guard.observe(document.documentElement, { childList: true, subtree: true });

    // Pause media while locked.
    document.querySelectorAll("video,audio").forEach((m) => m.pause());
  }

  function unlock() {
    if (guard) guard.disconnect();
    guard = null;
    if (overlay) overlay.remove();
    overlay = frame = null;
    document.documentElement.style.removeProperty("overflow");
  }

  window.addEventListener("message", async (e) => {
    if (!frame || e.source !== frame.contentWindow) return;
    if (!e.data || e.data.type !== "leetlock-solved") return;
    const { unlockMinutes = 30 } = await chrome.storage.sync.get("unlockMinutes");
    const site = lockedSite;
    if (!site) return unlock();
    const { unlocks = {} } = await chrome.storage.local.get("unlocks");
    unlocks[site] = Date.now() + unlockMinutes * 60 * 1000;
    await chrome.storage.local.set({ unlocks });
    check();
  });

  // Keep videos from playing behind the lock (Shorts/Reels autoplay as you scroll).
  document.addEventListener("play", (e) => { if (overlay || kicking) e.target.pause(); }, true);

  // YouTube and Instagram change pages without reloading, so watch the URL.
  let lastUrl = location.href;
  setInterval(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      check();
    }
  }, 300);
  window.addEventListener("popstate", () => check());

  chrome.storage.onChanged.addListener(() => check());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
  check();
})();
