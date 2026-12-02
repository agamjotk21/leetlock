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
  let shortcuts = []; // [{ label, url }] offered on the current lock screen
  const DEFAULT_ALWAYS_BLOCKED = ["youtube.com/shorts", "instagram.com/reel"];

  // An entry is a domain ("youtube.com") or a domain plus a path prefix ("youtube.com/shorts").
  // Domains also cover subdomains; a path matches every URL whose path starts with it.
  // `whole` makes the path match only at a "/" boundary, so "/@alex" doesn't also allow "/@alexfans".
  const matchesAt = (entry, hostname, pathname, whole = false) => {
    const s = entry.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "");
    const slash = s.indexOf("/");
    const site = slash < 0 ? s : s.slice(0, slash);
    const prefix = slash < 0 ? "" : s.slice(slash).replace(/\/+$/, "");
    const host = hostname.toLowerCase().replace(/^www\./, "");
    if (!site || !(host === site || host.endsWith("." + site))) return false;
    const path = pathname.toLowerCase();
    if (!prefix) return true;
    return whole ? path === prefix || path.startsWith(prefix + "/") : path.startsWith(prefix);
  };
  const matches = (entry) => matchesAt(entry, location.hostname, location.pathname);

  // On a YouTube video, the URL (/watch?v=...) doesn't say whose video it is, so read the
  // channel link from the page. Only trust it once YouTube's player shows this same video,
  // so a stale channel from the previous video can't slip through during in-page navigation.
  function youtubeChannelPaths() {
    if (!/(^|\.)youtube\.com$/.test(location.hostname) || location.pathname !== "/watch") return [];
    const videoId = new URLSearchParams(location.search).get("v");
    const watch = document.querySelector("ytd-watch-flexy");
    if (!videoId || !watch || watch.getAttribute("video-id") !== videoId) return [];
    const links = document.querySelectorAll(
      "ytd-watch-metadata #owner a[href], ytd-video-owner-renderer a[href], #upload-info a[href]"
    );
    const paths = new Set();
    for (const a of links) {
      const path = new URL(a.getAttribute("href"), location.origin).pathname;
      if (/^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)/.test(path)) paths.add(path);
    }
    return [...paths];
  }

  const isAllowed = (allowed) =>
    [location.pathname, ...youtubeChannelPaths()].some((path) =>
      allowed.some((entry) => matchesAt(entry, location.hostname, path, true)));

  async function check() {
    const { sites = [], unlockMinutes = 30, language = "javascript", alwaysBlocked = DEFAULT_ALWAYS_BLOCKED, allowed = [] } =
      await chrome.storage.sync.get(["sites", "unlockMinutes", "language", "alwaysBlocked", "allowed"]);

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

    // Always-allowed entries (a channel you want to keep watching) beat regular blocks.
    if (isAllowed(allowed)) return unlock();

    const { unlocks = {} } = await chrome.storage.local.get("unlocks");
    const stillLocked = hits.find((s) => !((unlocks[s] || 0) > Date.now()));
    if (!stillLocked) {
      unlock();
      const soonest = Math.min(...hits.map((s) => unlocks[s]));
      clearTimeout(relockTimer);
      relockTimer = setTimeout(check, soonest - Date.now() + 50);
      return;
    }
    lock(stillLocked, unlockMinutes, language, shortcutsFor(allowed));
  }

  // Allowed entries on this same site become one-click buttons on the lock screen,
  // so you can reach an allowed channel without typing its URL.
  function shortcutsFor(allowed) {
    return allowed
      .filter((entry) => entry.includes("/") && matchesAt(entry.slice(0, entry.indexOf("/")), location.hostname, "/"))
      .map((entry) => {
        const path = entry.slice(entry.indexOf("/"));
        const isYoutubeChannel = /(^|\.)youtube\.com$/.test(location.hostname) && /^\/@[^/]+$/.test(path);
        return {
          label: path.replace(/^\//, ""),
          url: location.origin + path + (isYoutubeChannel ? "/videos" : ""),
        };
      });
  }

  function lock(site, unlockMinutes, language, offered = []) {
    lockedSite = site;
    shortcuts = offered;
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
    if (offered.length) params.set("shortcuts", JSON.stringify(offered.map((s) => s.label)));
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
    if (!frame || e.source !== frame.contentWindow || !e.data) return;
    // A shortcut button sends only its index; the URL comes from our own allowed list.
    if (e.data.type === "leetlock-go") {
      const target = shortcuts[e.data.index];
      if (target) location.assign(target.url);
      return;
    }
    if (e.data.type !== "leetlock-solved") return;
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
  // On YouTube videos, also re-check once the channel for the current video shows up.
  let lastUrl = location.href;
  let lastChannels = "";
  setInterval(() => {
    const channels = youtubeChannelPaths().join(" ");
    if (location.href !== lastUrl || channels !== lastChannels) {
      lastUrl = location.href;
      lastChannels = channels;
      check();
    }
  }, 300);
  window.addEventListener("popstate", () => check());

  chrome.storage.onChanged.addListener(() => check());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
  check();
})();
