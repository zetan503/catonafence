#!/usr/bin/env node
// Shape-agnostic autopilot soak probe for Cat-on-a-Fence game.html builds.
//
// Loads the page (file:// or http), starts the game the way a player would
// (Enter, else click a Play/autopilot/start button), lets autopilot run for
// N seconds, then reads score/stage/lives from the DOM, falling back to
// window-global introspection. Collects console + page errors throughout.
//
// Usage: node soak.js <path-or-url> [seconds=160] [shot.png]
// Prints one JSON line: {errors, pageErrors, score, stage, lives, hi, notes}
"use strict";
const { chromium } = require("/tmp/node_modules/playwright-core");

(async () => {
  const target = process.argv[2];
  if (!target) { console.error("usage: soak.js <path-or-url> [seconds] [shot] [menu-shot]"); process.exit(2); }
  const seconds = parseInt(process.argv[3] || "160", 10);
  const shot = process.argv[4] || null;
  const menuShot = process.argv[5] || null;

  const url = /^https?:/.test(target) ? target : "file://" + require("path").resolve(target);
  const errors = [];
  const pageErrors = [];

  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-gpu"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
  page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 300)));

  await page.goto(url, { waitUntil: "load", timeout: 30000 });
  await page.waitForTimeout(3000); // menu + god-mode demo behind it
  if (menuShot) await page.screenshot({ path: menuShot });

  // Start the game: Enter (keep autopilot per spec), else click a start-ish button.
  await page.keyboard.press("Enter");
  await page.waitForTimeout(800);
  const started = await page.evaluate(() => {
    const vis = (el) => el && el.offsetParent !== null;
    const menuIds = ["menu", "start", "overlay"];
    const menuOpen = [...document.querySelectorAll("[id]")]
      .filter((el) => menuIds.some((m) => el.id.toLowerCase().includes(m)) && vis(el));
    return menuOpen.length === 0;
  });
  if (!started) {
    await page.evaluate(() => {
      const btns = [...document.querySelectorAll("button")];
      const b = btns.find((x) => /play|autopilot|start/i.test(x.textContent)) || btns[0];
      if (b) b.click();
    });
  }

  const probe = () => page.evaluate(() => {
    const out = { score: null, stage: null, lives: null, hi: null, source: null };
    // 1) DOM: any visible element whose id/name mentions score/stage/lives/hi.
    const grab = (re, key) => {
      if (out[key] !== null) return;
      for (const el of document.querySelectorAll("[id],[name]")) {
        const id = (el.id || el.getAttribute("name") || "").toLowerCase();
        if (re.test(id) && el.offsetParent !== null) {
          const m = (el.textContent || "").match(/-?\d[\d,]*/);
          if (m) { out[key] = parseInt(m[0].replace(/,/g, ""), 10); out.source = out.source || "dom:" + el.id; }
        }
      }
    };
    grab(/score/i, "score");
    grab(/stage|level|wave/i, "stage");
    grab(/lives?|hp/i, "lives");
    grab(/hi|best/i, "hi");
    // 2) Globals fallback: scan window for state-ish objects with numeric fields.
    if (out.score === null || out.stage === null) {
      for (const k of Object.keys(window)) {
        let v; try { v = window[k]; } catch { continue; }
        if (!v || typeof v !== "object") continue;
        const num = (o, names) => { for (const n of names) if (typeof o[n] === "number") return o[n]; return null; };
        const s = num(v, ["score", "points", "pts"]);
        const st = num(v, ["stage", "level", "wave"]);
        if (s !== null && out.score === null) { out.score = s; out.source = out.source || "global:" + k; }
        if (st !== null && out.stage === null) { out.stage = st; out.source = out.source || "global:" + k; }
        const l = num(v, ["lives", "life"]);
        if (l !== null && out.lives === null) out.lives = l;
      }
    }
    return out;
  });

  const t0 = Date.now();
  let mid = null;
  while ((Date.now() - t0) / 1000 < seconds) {
    await page.waitForTimeout(5000);
    if (!mid && (Date.now() - t0) / 1000 > seconds / 2) mid = await probe();
  }
  const final = await probe();
  if (shot) await page.screenshot({ path: shot });
  await browser.close();

  console.log(JSON.stringify({
    target: url, seconds, mid, final,
    consoleErrors: errors.length, errorSamples: errors.slice(0, 5),
    pageErrors: pageErrors.length, pageErrorSamples: pageErrors.slice(0, 5),
  }));
})().catch((e) => { console.error("FATAL", e); process.exit(1); });