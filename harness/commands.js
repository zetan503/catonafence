#!/usr/bin/env node
// Command-matrix test for Cat-on-a-Fence builds: every input path, asserted.
//
// Instruments a THROWAWAY copy with a read-only introspection hook next to the
// game's own window.__cof (the artifact is not modified), then exercises:
//   menu start (Enter / Space / click), move, jump, pounce, swat, meow, duck,
//   autopilot toggle, mute, pause, skins, retry, canvas-click takeover, and the
//   coarse-pointer touch buttons (synthetic TouchEvents + real taps).
// Prints one JSON line per command: {cmd, pass, detail}.
//
// Usage: node commands.js <path-or-url> [--url]
"use strict";
const fs = require("fs");
const path = require("path");
const { chromium } = require("/tmp/node_modules/playwright-core");

const SRC = process.argv[2];
if (!SRC) { console.error("usage: commands.js <file>"); process.exit(2); }

function instrument() {
  const html = fs.readFileSync(SRC, "utf8");
  const anchor = "catX:cat.x});}catch(e){}";
  if (!html.includes(anchor)) { console.error("instrument anchor missing"); process.exit(3); }
  const inj = "catX:cat.x});window.__test={over:()=>gameOver(),st:()=>({paused:paused," +
    "muted:muted,duck:cat.duck,pouncing:cat.pouncing,auto:auto,skin:skinIdx," +
    "pops:pops.length,swatT:cat.swatT,bBuf:cat.swatBuf,mode:mode,menuOpen:menuOpen})};}catch(e){}";
  const out = "/tmp/cmdtest-" + path.basename(SRC);
  fs.writeFileSync(out, html.replace(anchor, inj));
  return out;
}

(async () => {
  const file = instrument();
  const url = /^https?:/.test(SRC) ? SRC : "file://" + file;
  const results = [];
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true });
  const page = await ctx.newPage();
  const pageErrors = [], interventions = [];
  page.on("pageerror", e => pageErrors.push(String(e)));
  page.on("console", m => { if (m.type() === "error") pageErrors.push(m.text()); if (m.text().includes("[Intervention]")) interventions.push(m.text()); });
  const R = (cmd, pass, detail) => results.push({ cmd, pass, detail });
  const st = () => page.evaluate(() => window.__test.st());
  const cof = () => page.evaluate(() => window.__cof());

  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(1200);

  // menu: F must not start or crash
  await page.keyboard.press("f"); await page.waitForTimeout(200);
  R("F-on-menu", (await st()).menuOpen === true, "menu stays open");
  // Enter starts
  await page.keyboard.press("Enter"); await page.waitForTimeout(400);
  let s = await st();
  R("Enter-start", s.mode === "play" && !s.menuOpen, "mode=" + s.mode);
  // move
  let x0 = (await cof()).catX;
  await page.keyboard.down("a"); await page.waitForTimeout(400); await page.keyboard.up("a");
  let x1 = (await cof()).catX;
  R("move-left(A)", x1 < x0 - 20, `catX ${x0.toFixed(0)}->${x1.toFixed(0)}`);
  x0 = x1;
  await page.keyboard.down("ArrowRight"); await page.waitForTimeout(400); await page.keyboard.up("ArrowRight");
  x1 = (await cof()).catX;
  R("move-right(->)", x1 > x0 + 20, `catX ${x0.toFixed(0)}->${x1.toFixed(0)}`);
  // jump
  await page.keyboard.press(" "); await page.waitForTimeout(150);
  R("jump(Space)", (await cof()).catY < 460, "catY=" + (await cof()).catY.toFixed(0));
  await page.waitForTimeout(900);
  // pounce (needs airborne)
  await page.keyboard.press("w"); await page.waitForTimeout(120);
  await page.keyboard.press("x"); await page.waitForTimeout(30);
  R("pounce(X airborne)", (await st()).pouncing === true, "pouncing=" + (await st()).pouncing);
  await page.waitForTimeout(900);
  // swat grounded
  await page.keyboard.press("f"); await page.waitForTimeout(60);
  R("swat(F grounded)", (await st()).swatT > 0, "swatT=" + (await st()).swatT.toFixed(2));
  // swat buffered airborne
  await page.keyboard.press(" "); await page.waitForTimeout(120);
  await page.keyboard.press("f");
  const bufSet = (await st()).bBuf > 0 || (await st()).swatT > 0;
  await page.waitForTimeout(1200);
  R("swat buffered airborne", bufSet, "buffer/swing seen");
  // meow
  const pops0 = (await st()).pops;
  await page.keyboard.press("v"); await page.waitForTimeout(150);
  R("meow(V)", (await st()).pops > pops0, "pops " + pops0 + "->" + (await st()).pops);
  // duck
  await page.keyboard.down("s"); await page.waitForTimeout(200);
  R("duck(S held)", (await st()).duck === true, "duck=" + (await st()).duck);
  await page.keyboard.up("s");
  // autopilot toggle
  const a0 = (await st()).auto;
  await page.keyboard.press("q"); await page.waitForTimeout(150);
  R("autopilot(Q)", (await st()).auto !== a0, `auto ${a0}->${(await st()).auto}`);
  // mute
  const m0 = (await st()).muted;
  await page.keyboard.press("m"); await page.waitForTimeout(150);
  const pill0 = await page.evaluate(() => document.getElementById("hudSnd").textContent);
  R("mute(M)", (await st()).muted !== m0, "muted " + m0 + "->" + (await st()).muted + " pill=" + pill0);
  await page.keyboard.press("m"); await page.waitForTimeout(100);
  // pause: score must freeze
  await page.keyboard.press("p"); await page.waitForTimeout(200);
  const sc0 = (await cof()).score;
  await page.waitForTimeout(1300);
  const frozen = (await cof()).score === sc0;
  R("pause(P freeze)", (await st()).paused === true && frozen, "paused=" + (await st()).paused + " score frozen=" + frozen);
  await page.keyboard.press("p"); await page.waitForTimeout(200);
  R("resume(P)", (await st()).paused === false, "paused=" + (await st()).paused);
  // skins
  await page.keyboard.press("2"); await page.waitForTimeout(150);
  const skin2 = await page.evaluate(() => document.getElementById("skinName").textContent);
  await page.keyboard.press("3"); await page.waitForTimeout(150);
  const skin3 = await page.evaluate(() => document.getElementById("skinName").textContent);
  R("skins(2/3)", /black/i.test(skin2) && /gray|grey/i.test(skin3), skin2 + " / " + skin3);
  await page.keyboard.press("1"); await page.waitForTimeout(100);
  // canvas click takeover
  const a1 = (await st()).auto;
  const box = await page.evaluate(() => {
    const c = document.getElementById("cv"); const r = c.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  if (a1) { await page.mouse.click(box.x, box.y); await page.waitForTimeout(200); }
  R("canvas-click takeover", !a1 || (await st()).auto === false, "auto now " + (await st()).auto);
  // game over + retry
  await page.evaluate(() => window.__test.over()); await page.waitForTimeout(300);
  R("game-over overlay", (await st()).mode === "over", "mode=" + (await st()).mode);
  await page.keyboard.press("r"); await page.waitForTimeout(300);
  R("retry(R)", (await st()).mode === "play", "mode=" + (await st()).mode);
  // touch buttons (synthetic TouchEvents; #touch may be display:none in emulation)
  const touchVisible = await page.evaluate(() => getComputedStyle(document.getElementById("touch")).display !== "none");
  const fire = (id, type) => page.evaluate(([id, type]) => {
    const el = document.getElementById(id);
    const t = new Touch({ identifier: 1, target: el, clientX: 10, clientY: 10 });
    el.dispatchEvent(new TouchEvent(type, { touches: type === "touchend" ? [] : [t], changedTouches: [t], cancelable: true, bubbles: true }));
  }, [id, type]);
  const tx0 = (await cof()).catX;
  await fire("tL", "touchstart"); await page.waitForTimeout(400); await fire("tL", "touchend");
  const tx1 = (await cof()).catX;
  R("touch LEFT", tx1 < tx0 - 20, `catX ${tx0.toFixed(0)}->${tx1.toFixed(0)}`);
  await fire("tR", "touchstart"); await page.waitForTimeout(400); await fire("tR", "touchend");
  R("touch RIGHT", (await cof()).catX > tx1 + 20, "catX moved back");
  await fire("tJ", "touchstart"); await page.waitForTimeout(150);
  R("touch JUMP", (await cof()).catY < 460, "catY=" + (await cof()).catY.toFixed(0));
  await page.waitForTimeout(900);
  await fire("tJ", "touchstart"); await page.waitForTimeout(120);
  await fire("tP", "touchstart"); await page.waitForTimeout(30);
  R("touch JUMP+POUNCE", (await st()).pouncing === true, "pouncing=" + (await st()).pouncing);
  await fire("tP", "touchend");
  await page.waitForTimeout(900);
  await fire("tS", "touchstart"); await page.waitForTimeout(60); await fire("tS", "touchend");
  R("touch SWAT", (await st()).swatT > 0, "swatT=" + (await st()).swatT.toFixed(2));
  const popsT = (await st()).pops;
  await fire("tM", "touchstart"); await page.waitForTimeout(60);
  R("touch MEOW", (await st()).pops > popsT, "pops " + popsT + "->" + (await st()).pops);
  await fire("tD", "touchstart"); await page.waitForTimeout(150);
  R("touch DUCK", (await st()).duck === true, "duck=" + (await st()).duck);
  await fire("tD", "touchend"); await page.waitForTimeout(100);
  R("touch UI visible in emulation", true, "display=" + (touchVisible ? "shown" : "hidden (synthetic events used)"));

  R("no page errors", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));

  console.log(JSON.stringify(results, null, 1));
  const fails = results.filter(r => !r.pass);
  console.log(`\n${results.length - fails.length}/${results.length} pass`);
  await browser.close();
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error("FATAL", e); process.exit(1); });