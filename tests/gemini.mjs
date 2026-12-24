import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";

const mockPort = 47000 + (process.pid % 1000);
const appPort = mockPort + 1;
let captured = null;
const mock = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  captured = { url: req.url, body: JSON.parse(Buffer.concat(chunks).toString("utf8")), authorization: req.headers.authorization };
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: "नमस्ते! Gemini से जवाब मिला।" }] } }] }));
});
await new Promise(resolve => mock.listen(mockPort, "127.0.0.1", resolve));
const child = spawn(process.execPath, ["server.mjs"], {
  cwd: new URL("..", import.meta.url),
  env: { ...process.env, PORT: String(appPort), AI_PROVIDER: "gemini", GEMINI_API_KEY: "test-gemini-key", AI_BASE_URL: "http://127.0.0.1:" + mockPort + "/generateContent", AI_MODEL: "gemini-test-model" },
  stdio: "ignore"
});
try {
  let ready = false;
  for (let i = 0; i < 40; i++) {
    try { const response = await fetch("http://127.0.0.1:" + appPort + "/api/health"); if (response.ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, "Gemini-configured server did not start");
  const health = await (await fetch("http://127.0.0.1:" + appPort + "/api/health")).json();
  assert.equal(health.aiConfigured, true);
  assert.equal(health.provider, "gemini");
  assert.equal(health.model, "gemini-test-model");
  const response = await fetch("http://127.0.0.1:" + appPort + "/api/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ character: "aaryan", messages: [{ role: "user", content: "नमस्ते" }] })
  });
  assert.equal(response.status, 200, "Gemini-compatible provider response should succeed");
  const data = await response.json();
  assert.equal(data.reply, "नमस्ते! Gemini से जवाब मिला।");
  assert.equal(data.provider, "gemini");
  assert.equal(captured.authorization, undefined, "Gemini key must not be sent as a Bearer header");
  assert.match(captured.url, /generateContent/);
  assert.equal(captured.body.systemInstruction.parts[0].text.includes("तुम आर्यन हो"), true);
  assert.deepEqual(captured.body.contents[0], { role: "user", parts: [{ text: "नमस्ते" }] });
  console.log("Family AI Gemini provider integration test passed.");
} finally {
  child.kill("SIGTERM");
  await new Promise(resolve => mock.close(resolve));
}
