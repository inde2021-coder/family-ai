import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import chatHandler from "../api/chat.js";
import healthHandler from "../api/health.js";

class MockResponse extends EventEmitter {
  constructor() {
    super();
    this.headers = {};
    this.statusCode = 200;
    this.writableEnded = false;
    this.destroyed = false;
    this.body = "";
  }
  setHeader(name, value) { this.headers[name.toLowerCase()] = value; }
  writeHead(status, headers = {}) {
    this.statusCode = status;
    for (const [name, value] of Object.entries(headers)) this.setHeader(name, value);
  }
  end(body = "") {
    this.body = body;
    this.writableEnded = true;
  }
  json() { return this.body ? JSON.parse(this.body) : null; }
}

function request(method, body) {
  return {
    method,
    url: method === "GET" ? "/api/health" : "/api/chat",
    headers: { "content-type": "application/json" },
    socket: { remoteAddress: "127.0.0.1" },
    body
  };
}

const previousProvider = process.env.AI_PROVIDER;
const previousKey = process.env.GEMINI_API_KEY;
const previousModel = process.env.AI_MODEL;
const previousFetch = globalThis.fetch;
try {
  process.env.AI_PROVIDER = "gemini";
  delete process.env.GEMINI_API_KEY;
  process.env.AI_MODEL = "gemini-2.0-flash";

  const healthResponse = new MockResponse();
  await healthHandler(request("GET"), healthResponse);
  assert.equal(healthResponse.statusCode, 200);
  assert.deepEqual(healthResponse.json(), {
    ok: true, service: "family-ai-api", aiConfigured: false, provider: "none", model: "gemini-2.0-flash"
  });

  const wrongMethodResponse = new MockResponse();
  await chatHandler(request("GET"), wrongMethodResponse);
  assert.equal(wrongMethodResponse.statusCode, 405);
  assert.equal(wrongMethodResponse.headers.allow, "POST");

  process.env.GEMINI_API_KEY = "test-gemini-key";
  let capturedRequest;
  globalThis.fetch = async (url, options) => {
    capturedRequest = { url: String(url), options, body: JSON.parse(options.body) };
    return {
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: "आर्यन: नमस्ते।" }] } }] })
    };
  };
  const chatResponse = new MockResponse();
  await chatHandler(request("POST", {
    character: "aaryan",
    messages: [{ role: "user", content: "नमस्ते" }]
  }), chatResponse);
  assert.equal(chatResponse.statusCode, 200);
  assert.equal(chatResponse.json().reply, "आर्यन: नमस्ते।");
  assert.equal(chatResponse.json().provider, "gemini");
  assert.equal(capturedRequest.options.headers["content-type"], "application/json");
  assert.equal(capturedRequest.body.contents[0].parts[0].text, "नमस्ते");
  assert.match(capturedRequest.url, /gemini-2\.0-flash:generateContent/);
  assert.match(capturedRequest.url, /key=test-gemini-key/);
  console.log("Vercel serverless API function tests passed.");
} finally {
  globalThis.fetch = previousFetch;
  if (previousProvider === undefined) delete process.env.AI_PROVIDER; else process.env.AI_PROVIDER = previousProvider;
  if (previousKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previousKey;
  if (previousModel === undefined) delete process.env.AI_MODEL; else process.env.AI_MODEL = previousModel;
}
