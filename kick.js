// The "get kicked out" animation shown before leaving an always-blocked page (Shorts, Reels).
// A boot swings in, the page gets launched off-screen, a verdict pops up, then `done()` runs.
function leetlockKick(subtitle, done) {
  const HEADLINES = ["NOPE.", "DENIED.", "NOT TODAY.", "BEGONE.", "NICE TRY."];
  const headline = HEADLINES[Math.floor(Math.random() * HEADLINES.length)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Shadow DOM keeps the site's CSS from touching the animation.
  const host = document.createElement("div");
  host.setAttribute("style", "position:fixed!important;inset:0!important;z-index:2147483647!important;" +
    "display:block!important;pointer-events:auto!important;margin:0!important;border:0!important;");
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `
    <style>
      * { box-sizing: border-box; }
      .bg { position: fixed; inset: 0; background: radial-gradient(circle at 50% 45%, #1a1f2e, #07080c 70%); opacity: 0; }
      .boot { position: fixed; left: 0; bottom: 0; font-size: 30vmin; line-height: 1; opacity: 0;
        transform-origin: 30% 30%; filter: drop-shadow(0 1.5vmin 2vmin rgba(0,0,0,.55)); will-change: transform; }
      .boot span { display: inline-block; } /* 🥾 already points right, toe forward */
      .boom { position: fixed; left: 50%; top: 50%; font-size: 26vmin; line-height: 1; opacity: 0;
        transform: translate(-50%, -50%) scale(0); }
      .msg { position: fixed; inset: 0; display: grid; place-items: center; text-align: center; opacity: 0;
        color: #fff; font: 900 13vmin/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        letter-spacing: -.03em; text-shadow: 0 .6vmin 0 #ff4d4d, 0 1.2vmin 3vmin rgba(0,0,0,.6); }
      .msg small { display: block; margin-top: 3vmin; font-size: 3.4vmin; font-weight: 600; letter-spacing: 0;
        color: #9aa3b8; text-shadow: none; }
    </style>
    <div class="bg"></div>
    <div class="msg"><div><span class="h"></span><small class="s"></small></div></div>
    <div class="boom">💥</div>
    <div class="boot"><span>🥾</span></div>`;
  root.querySelector(".h").textContent = headline;
  root.querySelector(".s").textContent = subtitle;
  document.documentElement.appendChild(host);

  const $ = (sel) => root.querySelector(sel);
  const fwd = { fill: "forwards" };

  if (reduced) {
    $(".bg").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, ...fwd });
    $(".msg").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, ...fwd });
    setTimeout(done, 1100);
    return;
  }

  const IMPACT = 520; // ms when the boot connects
  const BOOT_MS = 800;
  // Where the boot sits when its toe is at the center of the screen.
  const HIT = "translate(calc(50vw - 27vmin), calc(-50vh + 17vmin))";

  // 1. Peek in at the bottom-left, wind up, then swing the toe into the center and drop away.
  $(".boot").animate([
    { opacity: 1, transform: "translate(-22vmin, 14vmin) rotate(10deg)", easing: "ease-out" },
    { opacity: 1, transform: "translate(-10vmin, 6vmin) rotate(35deg)", offset: 0.4, easing: "cubic-bezier(.6,0,1,.6)" },
    { opacity: 1, transform: `${HIT} rotate(-22deg)`, offset: IMPACT / BOOT_MS, easing: "ease-out" },
    { opacity: 1, transform: `${HIT} translate(-3vmin, 2vmin) rotate(-10deg)`, offset: 0.78, easing: "ease-in" },
    { opacity: 0, transform: `${HIT} translate(-25vmin, 45vmin) rotate(20deg)` },
  ], { duration: BOOT_MS, ...fwd });

  // 2. Impact burst.
  $(".boom").animate([
    { opacity: 1, transform: "translate(-50%, -50%) scale(0) rotate(-20deg)" },
    { opacity: 1, transform: "translate(-50%, -50%) scale(1.35) rotate(8deg)", offset: 0.35 },
    { opacity: 0, transform: "translate(-50%, -50%) scale(1.6) rotate(15deg)" },
  ], { duration: 520, delay: IMPACT, easing: "ease-out", ...fwd });

  // 3. Launch the page itself up and off to the right, spinning.
  const page = document.body;
  if (page) {
    page.style.setProperty("transform-origin",
      `${scrollX + innerWidth / 2}px ${scrollY + innerHeight / 2}px`, "important");
    page.animate([
      { transform: "none", filter: "none", easing: "ease-out" },
      { transform: "translate(3vw, -1vh) rotate(-4deg) scale(.96)", offset: 0.08, easing: "cubic-bezier(.3,.2,.7,1)" },
      { transform: "translate(130vw, -90vh) rotate(420deg) scale(.2)", filter: "blur(1px)" },
    ], { duration: 750, delay: IMPACT, ...fwd });
  }

  // 4. Darken behind everything (after the page is mostly gone) and pop the verdict.
  $(".bg").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: IMPACT + 380, ...fwd });
  $(".msg").animate([
    { opacity: 0, transform: "scale(.4) rotate(-6deg)" },
    { opacity: 1, transform: "scale(1.12) rotate(2deg)", offset: 0.6 },
    { opacity: 1, transform: "scale(1) rotate(0deg)" },
  ], { duration: 420, delay: IMPACT + 520, easing: "cubic-bezier(.2,.9,.3,1.3)", ...fwd });

  setTimeout(done, IMPACT + 1600);
}
