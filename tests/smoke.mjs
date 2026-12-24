import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";
import { validateHistoryBackup } from "../history-backup.js";
import assert from "node:assert/strict";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const backupModule = readFileSync(new URL("../history-backup.js", import.meta.url), "utf8");
const uiSource = html + app;
const serverSource = readFileSync(new URL("../server.mjs", import.meta.url), "utf8");
const serviceWorker = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const manifest = readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8");
for (const token of [
  "FAMILY AI", "पाँच अलग व्यक्तित्व", "5 परिवार सदस्य · तारा आपकी वयस्क साथी", 'id="chatMood"', "function inferMood(chatKey,message)", "function relationshipLabel(chatKey)", "रिश्ता: पिता · बेटी · भरोसा", "आर्यन", "नायरा", "रुद्र", "तारा",
  'data-chat="group"', 'id="composer"', 'id="voiceBtn"', 'id="micBtn"', 'window.SpeechRecognition||window.webkitSpeechRecognition', 'recognition.lang=$("#voiceLanguage")?.value||"hi-IN"', 'function renderMessage(message,chatKey)', 'function splitSpeakerLines(text)', "hello:\"आर्यन: सब आ गए?\\nनायरा:", "hello:\"नायरा: आज आखिर हमें साथ बैठने का समय मिला।\\nआर्यन:", 'renderMessage({who:p.name,text:reply},chatKey)', 'const styles={aaryan:', 'utterance.pitch=style.pitch', 'speechSynthesis.getVoices()', 'function speakFamilyText', 'populateVoiceChoices', 'id="voiceLanguage"', 'id="voiceSelect"', 'id="autoSpeak"', 'id="stopVoice"', 'utterance.pitch=style.pitch', 'autoSpeak', 'बोला गया संदेश तैयार है।', "आवाज़ · ब्राउज़र/डिवाइस समर्थन पर निर्भर",
  'data-chat="couple"', 'data-chat="aarav"', 'तारा के पिता', 'आरव', 'तारा का निजी कोना', 'आरव)\\s*[:：-]', 'class="rooms"', 'data-room="bedroom"', 'roomPrompts={hall:', 'bedroom:"आर्यन और नायरा', 'const roomPrompts={hall:', 'roomPrompts[room]', 'कमरा चुनें और वहीं से बातचीत शुरू करें', 'class="scenes"', 'data-scene="morning"', 'data-scene="tea"', 'data-scene="meeting"', 'data-scene="weekend"', 'scenePrompts={morning:', 'manifest.webmanifest', 'serviceWorker.register',
  'AI कुंजी सेट · कनेक्शन जाँचना बाकी', 'fetch("./api/chat"', 'id="stopReply"', 'new AbortController()', 'signal:controller.signal', 'error.name==="AbortError"', 'जवाब रोक दिया गया।', '$("#stopReply").addEventListener("click"', 'डेमो जवाब', 'historyToggle', 'clearHistory', 'family-ai-local-history-consent-v1', 'function persistHistories()', 'localStorage.removeItem(HISTORY_KEY)'
]) assert.ok(uiSource.includes(token), "Missing expected UI feature: " + token);
for (const token of ["AI_GATEWAY_API_KEY", "GEMINI_API_KEY", "gemini-2.0-flash", 'provider === "gemini"', "systemInstruction", "api.openai.com/v1/chat/completions", "ai-gateway.vercel.sh/v1/chat/completions", "aaryan:", "nayra:", "rudra:", "tara:", "group:", "couple:", "aarav:", "तुम तारा हो, 21 वर्ष की वयस्क", "तुम आरव हो, तारा के पिता", "आरव का तारा से केवल पिता-पुत्री का रिश्ता है", "भावनात्मक दबाव, नियंत्रण या जलन को प्यार मत बताओ", "रुद्र और तारा को इस कमरे की बातचीत में न लाएँ", "/api/health", "/api/chat", "MAX_BODY", "MAX_REQUESTS", "MAX_TRACKED_IPS", "rateLimitChecks", "res.once(\"close\", onResponseClose)", "abortController.signal", "clearTimeout(timeout)", "सीधे उससे सवाल या आदेश करे", "अभी Family AI के पास फोन, Android सेटिंग्स या अन्य ऐप्स को नियंत्रित करने का कोई टूल/अनुमति नहीं है", "संवेदनशील कार्रवाई से पहले स्पष्ट पुष्टि"]) {
  assert.ok(serverSource.includes(token), "Missing backend requirement: " + token);
}
const parserSource = app.match(/function splitSpeakerLines\(text\)\{[\s\S]*?\nfunction renderMessage/);
assert.ok(parserSource, "Group speaker parser must be present");
const splitSpeakerLines = new Function(parserSource[0].replace(/\nfunction renderMessage$/, "") + "; return splitSpeakerLines;")();
assert.deepEqual(splitSpeakerLines("आर्यन: नमस्ते\nनायरा: कैसी हो?"), [{ speaker: "आर्यन", text: "नमस्ते" }, { speaker: "नायरा", text: "कैसी हो?" }]);
assert.equal(splitSpeakerLines("परिवार आज साथ बैठा है।"), null, "Unlabelled group text must render once, not duplicate");
assert.ok(app.includes("function appendHistory(key,message)"), "Conversation history must be bounded in memory");
assert.ok(app.includes('if(chatKey==="aarav")return "रिश्ता: पिता · बेटी · भरोसा"'), "Aarav UI must explicitly identify the father-daughter relationship");
assert.ok(app.includes("browser storage से इतिहास मिटाने की पुष्टि नहीं हो सकी"), "History deletion failures must be disclosed");
assert.ok(!serverSource.includes("tara_aarav:"), "Removed incorrect Tara-Aarav romantic profile must not return");
assert.match(serverSource, /group:\s*\{[\s\S]*?आरव तारा के पिता हैं[\s\S]*?तारा और उपयोगकर्ता वयस्क प्रेमी\/साथी हैं[\s\S]*?वही सदस्य पहले और मुख्य जवाब दे[\s\S]*?2-4 सदस्य अपनी अलग राय दें/, "Group prompt must preserve family roles and directed/group response behavior");
assert.ok(!readme.includes("profiles)\\n- Stop-generation"), "README feature list must use real line breaks");
assert.ok(serviceWorker.includes('url.pathname.includes("/api/")'), "Service worker must never cache API responses");
assert.ok(serviceWorker.includes('request.mode === "navigate"'), "Navigation must refresh from network and fall back offline");
assert.ok(serviceWorker.includes('const CACHE = "family-ai-shell-v3"'), "Service worker cache must be versioned");
assert.ok(serviceWorker.includes('"./icon.svg"'), "Service worker shell must cache the PWA icon");
assert.ok(serviceWorker.includes('"./app.js"') && serviceWorker.includes('"./history-backup.js"'), "Service worker must cache app modules");
assert.ok(manifest.includes('"src": "./icon.svg"'), "PWA manifest must provide an install icon");
assert.ok(serverSource.includes('["/icon.svg", "icon.svg"]'), "PWA icon must be served from the public allowlist");
const q = String.fromCharCode(39);
const cspScriptPolicy = "script-src " + q + "self" + q + ";";
assert.ok(serverSource.includes(cspScriptPolicy), "CSP must allow only same-origin scripts");
assert.ok(!serverSource.includes("script-src " + q + "self" + q + " " + q + "unsafe-inline"), "CSP must block inline JavaScript");
assert.ok(html.includes('<script type="module" src="./app.js"></script>'), "Application must load externally");
assert.doesNotMatch(html, /onclick=/i, "Inline event handlers must be removed");
assert.ok(app.includes('import { validateHistoryBackup } from "./history-backup.js";'));
assert.ok(app.includes('$("#exportHistory").addEventListener("click",downloadHistoryBackup)'));
assert.ok(app.includes('$("#importHistory").addEventListener("click"'));
assert.ok(backupModule.includes("MAX_BACKUP_CHARS = 5_000_000"));
assert.ok(app.includes("const saved=persistHistories()"), "Backup restore must report storage failures accurately");
assert.throws(() => validateHistoryBackup("not-json", ["aaryan"], new Set(["आप"])));
const validBackup = JSON.stringify({ schemaVersion: 1, chats: { aaryan: [{ who: "आप", text: "नमस्ते" }], group: [] } });
assert.deepEqual(validateHistoryBackup(validBackup, ["aaryan", "group"], new Set(["आप", "आर्यन"])), { aaryan: [{ who: "आप", text: "नमस्ते" }], group: [] });
assert.throws(() => validateHistoryBackup(JSON.stringify({ schemaVersion: 2, chats: { aaryan: [], group: [] } }), ["aaryan", "group"], new Set(["आप"])), /समर्थित backup/);
assert.throws(() => validateHistoryBackup(JSON.stringify({ schemaVersion: 1, chats: { aaryan: [{ who: "अजनबी", text: "x" }], group: [] } }), ["aaryan", "group"], new Set(["आप"])), /अमान्य/);
assert.throws(() => validateHistoryBackup(JSON.stringify({ schemaVersion: 1, chats: { aaryan: [], other: [] } }), ["aaryan", "group"], new Set(["आप"])), /अनजान चैट/);
const port = 41000 + (process.pid % 10000);
const child = spawn(process.execPath, ["server.mjs"], {
  cwd: new URL("..", import.meta.url),
  env: { ...process.env, PORT: String(port), AI_GATEWAY_API_KEY: "", TRUST_PROXY: "true", FAMILY_AI_FUNCTION: "0" },
  stdio: "inherit"
});
const base = "http://127.0.0.1:" + port;
try {
  let ready = false;
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(base + "/api/health"); if (r.ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, "API server did not start");
  const health = await (await fetch(base + "/api/health")).json();
  assert.equal(health.ok, true);
  assert.equal(health.aiConfigured, false);
  const manifestResponse = await fetch(base + "/manifest.webmanifest");
  assert.equal(manifestResponse.status, 200);
  const servedManifest = await manifestResponse.json();
  assert.ok(servedManifest.icons.some(icon => icon.src === "./icon.svg"), "Served PWA manifest must advertise its icon");
  const appResponse = await fetch(base + "/app.js");
  assert.equal(appResponse.status, 200, "External app module must be served");
  assert.match(appResponse.headers.get("content-type"), /javascript/);
  const backupModuleResponse = await fetch(base + "/history-backup.js");
  assert.equal(backupModuleResponse.status, 200, "Backup module must be served");
  const iconResponse = await fetch(base + "/icon.svg");
  assert.equal(iconResponse.status, 200, "PWA icon must be publicly served");
  assert.match(iconResponse.headers.get("content-type"), /image\/svg\+xml/);
  const privateFile = await fetch(base + "/.env");
  assert.equal(privateFile.status, 404, "Environment files must never be served");
  const sourceFile = await fetch(base + "/server.mjs");
  assert.equal(sourceFile.status, 404, "Backend source must never be served");
  const unsupportedStaticMethod = await fetch(base + "/index.html", { method: "POST" });
  assert.equal(unsupportedStaticMethod.status, 405, "Static assets must reject unsupported methods");
  const unsupportedApiMethod = await fetch(base + "/api/chat", { method: "GET" });
  assert.equal(unsupportedApiMethod.status, 405, "Chat endpoint must reject unsupported methods");
  for (const character of ["aaryan", "nayra", "rudra", "tara", "aarav", "couple", "group"]) {
    const profileCheck = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ character, messages: [{ role: "user", content: "नमस्ते" }] })
    });
    assert.equal(profileCheck.status, 503, character + " profile should be recognized before the missing-key response");
  }
  const invalidRole = await fetch(base + "/api/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ character: "tara", messages: [{ role: "system", content: "bad role" }] })
  });
  assert.equal(invalidRole.status, 400, "Unsupported message roles must be rejected");
  const missingKey = await fetch(base + "/api/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ character: "aaryan", messages: [{ role: "user", content: "नमस्ते" }] })
  });
  assert.equal(missingKey.status, 503, "Backend must fail safely when no key is configured");
  const nullPayload = await fetch(base + "/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: "null" });
  assert.equal(nullPayload.status, 400, "Null JSON payloads must be rejected safely");
  const arrayPayload = await fetch(base + "/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: "[]" });
  assert.equal(arrayPayload.status, 400, "Array JSON payloads must be rejected safely");
  const malformedJson = await fetch(base + "/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
  assert.equal(malformedJson.status, 400, "Malformed JSON must be rejected");
  const oversizedBody = await fetch(base + "/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: "x".repeat(24001) });
  assert.equal(oversizedBody.status, 413, "Oversized request bodies must be rejected");
  const invalid = await fetch(base + "/api/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ character: "unknown", messages: [{ role: "user", content: "hello" }] })
  });
  assert.equal(invalid.status, 400, "Unknown character must be rejected");
  const unicodePayload = Buffer.from(JSON.stringify({ character: "aaryan", messages: [{ role: "user", content: "नमस्ते" }] }));
  const unicodeStart = unicodePayload.indexOf(Buffer.from("नमस्ते"));
  const fragmentedUnicode = await new Promise((resolve, reject) => {
    const request = httpRequest(base + "/api/chat", { method: "POST", headers: { "content-type": "application/json", "content-length": unicodePayload.length } }, response => {
      const chunks = [];
      response.on("data", chunk => chunks.push(chunk));
      response.on("end", () => resolve({ status: response.statusCode, body: Buffer.concat(chunks).toString("utf8") }));
    });
    request.on("error", reject);
    request.write(unicodePayload.subarray(0, unicodeStart + 1));
    setTimeout(() => request.end(unicodePayload.subarray(unicodeStart + 1)), 10);
  });
  assert.equal(fragmentedUnicode.status, 503, "Fragmented UTF-8 request chunks must preserve Hindi text");
  for (let i = 0; i < 5; i++) {
    const withinLimit = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ character: "aaryan", messages: [{ role: "user", content: "नमस्ते" }] })
    });
    assert.equal(withinLimit.status, 503, "Requests within the per-IP limit should reach safe provider configuration validation");
  }
  const overLimit = await fetch(base + "/api/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ character: "aaryan", messages: [{ role: "user", content: "नमस्ते" }] })
  });
  assert.equal(overLimit.status, 429, "Per-IP rate limiter must reject the request after 20 requests in its window");
  const separateClient = await fetch(base + "/api/chat", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.10" }, body: JSON.stringify({ character: "aaryan", messages: [{ role: "user", content: "नमस्ते" }] }) });
  assert.equal(separateClient.status, 503, "Trusted proxy client IPs must receive separate rate-limit buckets");
  console.log("Family AI UI and API smoke tests passed.");
} finally {
  child.kill("SIGTERM");
}

const mockPort = port + 1;
const aiPort = port + 2;
let capturedProviderRequest = null;
let providerAbortObserved = false;
let resolveSlowRequestStarted;
let resolveProviderAbort;
const slowRequestStarted = new Promise(resolve => { resolveSlowRequestStarted = resolve; });
const providerAbort = new Promise(resolve => { resolveProviderAbort = resolve; });
const mockProvider = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  capturedProviderRequest = { authorization: req.headers.authorization, body: JSON.parse(Buffer.concat(chunks).toString("utf8")) };
  if (req.url === "/slow") {
    resolveSlowRequestStarted();
    res.once("close", () => { providerAbortObserved = true; resolveProviderAbort(); });
    return;
  }
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ choices: [{ message: { content: "आर्यन: नमस्ते।\nनायरा: आपका स्वागत है।" } }] }));
});
await new Promise(resolve => mockProvider.listen(mockPort, "127.0.0.1", resolve));
const aiChild = spawn(process.execPath, ["server.mjs"], {
  cwd: new URL("..", import.meta.url),
  env: { ...process.env, PORT: String(aiPort), AI_GATEWAY_API_KEY: "", OPENAI_API_KEY: "test-openai-key", AI_BASE_URL: "http://127.0.0.1:" + mockPort + "/v1/chat/completions", TRUST_PROXY: "", FAMILY_AI_FUNCTION: "0" },
  stdio: "inherit"
});
try {
  let ready = false;
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch("http://127.0.0.1:" + aiPort + "/api/health"); if (r.ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, "AI-configured API server did not start");
  const aiResponse = await fetch("http://127.0.0.1:" + aiPort + "/api/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ character: "group", messages: [{ role: "user", content: "सब लोग नमस्ते कहो" }] })
  });
  assert.equal(aiResponse.status, 200, "Configured provider should return an AI response");
  const aiData = await aiResponse.json();
  assert.equal(aiData.reply, "आर्यन: नमस्ते।\nनायरा: आपका स्वागत है।");
  assert.equal(capturedProviderRequest.authorization, "Bearer test-openai-key");
  assert.equal(capturedProviderRequest.body.model, "gpt-4o-mini");
  assert.match(capturedProviderRequest.body.messages[0].content, /आरव तारा के पिता हैं/);
  assert.deepEqual(capturedProviderRequest.body.messages[1], { role: "user", content: "सब लोग नमस्ते कहो" });

  const gatewayPort = aiPort + 1;
  const gatewayChild = spawn(process.execPath, ["server.mjs"], {
    cwd: new URL("..", import.meta.url),
    env: { ...process.env, PORT: String(gatewayPort), AI_GATEWAY_API_KEY: "test-gateway-key", OPENAI_API_KEY: "ignored-openai-key", AI_BASE_URL: "http://127.0.0.1:" + mockPort + "/v1/chat/completions", TRUST_PROXY: "" },
    stdio: "inherit"
  });
  try {
    let gatewayReady = false;
    for (let i = 0; i < 40; i++) {
      try { const r = await fetch("http://127.0.0.1:" + gatewayPort + "/api/health"); if (r.ok) { gatewayReady = true; break; } } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(gatewayReady, "Gateway-configured API server did not start");
    const gatewayResponse = await fetch("http://127.0.0.1:" + gatewayPort + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ character: "aaryan", messages: [{ role: "user", content: "नमस्ते" }] })
    });
    assert.equal(gatewayResponse.status, 200, "Gateway provider should return an AI response");
    assert.equal(capturedProviderRequest.authorization, "Bearer test-gateway-key");
    assert.equal(capturedProviderRequest.body.model, "openai/gpt-4o-mini");

    const abortPort = aiPort + 2;
    const abortChild = spawn(process.execPath, ["server.mjs"], {
      cwd: new URL("..", import.meta.url),
      env: { ...process.env, PORT: String(abortPort), AI_GATEWAY_API_KEY: "", OPENAI_API_KEY: "test-openai-key", AI_BASE_URL: "http://127.0.0.1:" + mockPort + "/slow", TRUST_PROXY: "" },
      stdio: "inherit"
    });
    try {
      let abortReady = false;
      for (let i = 0; i < 40; i++) {
        try { const r = await fetch("http://127.0.0.1:" + abortPort + "/api/health"); if (r.ok) { abortReady = true; break; } } catch {}
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      assert.ok(abortReady, "Abort-test API server did not start");
      const clientAbort = new AbortController();
      const pendingRequest = fetch("http://127.0.0.1:" + abortPort + "/api/chat", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ character: "aaryan", messages: [{ role: "user", content: "लंबा जवाब दो" }] }),
        signal: clientAbort.signal
      }).catch(error => error);
      await Promise.race([slowRequestStarted, new Promise((_, reject) => setTimeout(() => reject(new Error("Mock provider did not receive abort-test request")), 3000))]);
      clientAbort.abort();
      await pendingRequest;
      await Promise.race([providerAbort, new Promise((_, reject) => setTimeout(() => reject(new Error("Upstream provider request was not aborted")), 3000))]);
      assert.equal(providerAbortObserved, true, "Client cancellation must abort the upstream AI request");
    } finally {
      abortChild.kill("SIGTERM");
    }
  } finally {
    gatewayChild.kill("SIGTERM");
  }
} finally {
  aiChild.kill("SIGTERM");
  await new Promise(resolve => mockProvider.close(resolve));
}
console.log("Family AI UI, API and provider integration tests passed.");
