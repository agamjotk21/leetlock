const hostEl = document.getElementById("host");
const toggle = document.getElementById("toggle");
const status = document.getElementById("status");
let host = null;
let path = "/";

document.getElementById("opts").onclick = () => chrome.runtime.openOptionsPage();

async function render() {
  const { sites = [] } = await chrome.storage.sync.get("sites");
  const { unlocks = {} } = await chrome.storage.local.get("unlocks");
  const site = sites.find((entry) => {
    const slash = entry.indexOf("/");
    const h = slash < 0 ? entry : entry.slice(0, slash);
    const prefix = slash < 0 ? "" : entry.slice(slash);
    return (host === h || host.endsWith("." + h)) && (!prefix || path.startsWith(prefix));
  });
  toggle.className = site ? "on" : "";
  toggle.textContent = site ? "Unblock this site" : "Block this site";
  toggle.disabled = false;
  const unlocked = site && (unlocks[site] || 0) > Date.now();
  status.textContent = !site
    ? ""
    : unlocked
      ? `Unlocked for ${Math.ceil((unlocks[site] - Date.now()) / 60000)} more min. Unblocking still needs a solve.`
      : "Unblocking needs a solved problem.";
  // While a site is unlocked, let you end the unlock early. Open tabs relock right away.
  const lockNow = document.getElementById("locknow");
  lockNow.hidden = !unlocked;
  lockNow.onclick = async () => {
    const { unlocks: current = {} } = await chrome.storage.local.get("unlocks");
    delete current[site];
    await chrome.storage.local.set({ unlocks: current });
    render();
  };
  toggle.onclick = async () => {
    if (site) {
      // Removing a block always costs a solve. Settings runs the problem, then removes it.
      chrome.tabs.create({ url: chrome.runtime.getURL("options.html#unblock=" + encodeURIComponent(site)) });
      window.close();
      return;
    }
    await chrome.storage.sync.set({ sites: [...sites, host] });
    render();
  };
}

chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  try {
    const url = new URL(tab.url);
    if (!/^https?:$/.test(url.protocol)) throw 0;
    host = url.hostname.replace(/^www\./, "");
    path = url.pathname.toLowerCase();
    hostEl.textContent = host;
    render();
  } catch {
    hostEl.textContent = "Can't block this page.";
    toggle.disabled = true;
  }
});
