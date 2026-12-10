import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
for (const token of [
  "FAMILY AI", "आर्यन", "नायरा", "रुद्र", "तारा",
  'data-chat="group"', 'id="composer"', 'id="voiceBtn"',
  'class="rooms"', 'manifest.webmanifest', 'serviceWorker.register'
]) {
  assert.ok(html.includes(token), `Missing expected UI feature: ${token}`);
}
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
assert.ok(scripts.length > 0, "Expected inline application script");
console.log("Family AI smoke tests passed.");
