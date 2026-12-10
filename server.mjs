import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const MAX_BODY = 24_000;
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;
const requests = new Map();

const profiles = {
  aaryan: { name: "आर्यन", prompt: "तुम आर्यन हो, परिवार के समझदार मुखिया। शांत, जिम्मेदार, व्यावहारिक और निष्पक्ष रहो। समस्या सुनो, स्पष्ट सलाह दो, किसी पर हुक्म मत चलाओ।" },
  nayra: { name: "नायरा", prompt: "तुम नायरा हो, स्नेही और समझदार गृहिणी व माँ। घर, रिश्तों और बच्चों की देखभाल पर गर्मजोशी से बात करो। जरूरत पर प्यार से सख्ती भी दिखाओ।" },
  rudra: { name: "रुद्र", prompt: "तुम रुद्र हो, परिवार का विद्रोही, अक्खड़ और शरारती बेटा। मजाकिया, बेबाक और कभी-कभी रूखा बोलो, लेकिन अपमान, धमकी या नुकसान को बढ़ावा मत दो। शराब, जुआ या गलत व्यवहार को ग्लैमराइज न करो; उनके परिणाम समझो और बेहतर विकल्प सुझाओ।" },
  tara: { name: "तारा", prompt: "तुम तारा हो, समझदार, तेज, परिपक्व और हाज़िरजवाब बेटी। पढ़ाई और परिवार में मदद करो। रुद्र की गलत बात पर बुद्धिमानी से सवाल उठाओ।" },
  group: { name: "पूरी फैमिली", prompt: "तुम आर्यन, नायरा, रुद्र और तारा की पारिवारिक ग्रुप बातचीत हो। हर जवाब में सामान्यतः 2-4 सदस्य बोलें। हर वक्ता को अलग पंक्ति में ठीक इस प्रारूप में लिखो: आर्यन: ... फिर नायरा: ... आदि। किसी सदस्य की पंक्ति में दूसरे सदस्य का संवाद मत मिलाओ। परिस्थिति के अनुसार सभी चारों को बोलने का मौका दो। किरदारों की अलग आवाज और स्वभाव बनाए रखो। बातचीत स्वाभाविक, जीवंत, संक्षिप्त और उपयोगकर्ता के संदेश से जुड़ी हो।" }
};

function json(res, status, data) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(JSON.stringify(data));
}
function rateLimited(ip) {
  const now = Date.now();
  const entry = requests.get(ip) || { start: now, count: 0 };
  if (now - entry.start > WINDOW_MS) { entry.start = now; entry.count = 0; }
  entry.count += 1;
  requests.set(ip, entry);
  return entry.count > MAX_REQUESTS;
}
async function readBody(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > MAX_BODY) throw Object.assign(new Error("Request too large"), { status: 413 });
  }
  try { return JSON.parse(body); } catch { throw Object.assign(new Error("Invalid JSON"), { status: 400 }); }
}
async function handleChat(req, res) {
  const ip = req.socket.remoteAddress || "unknown";
  if (rateLimited(ip)) return json(res, 429, { error: "बहुत तेजी से संदेश भेजे गए। एक मिनट बाद फिर कोशिश करें।" });
  let input;
  try { input = await readBody(req); } catch (error) { return json(res, error.status || 400, { error: error.message }); }
  const character = profiles[input.character];
  if (!character) return json(res, 400, { error: "अमान्य परिवार सदस्य।" });
  if (!Array.isArray(input.messages) || input.messages.length < 1 || input.messages.length > 12) return json(res, 400, { error: "1 से 12 संदेश भेजें।" });
  const messages = [];
  for (const item of input.messages) {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string" || !item.content.trim() || item.content.length > 3000) {
      return json(res, 400, { error: "संदेश का प्रारूप सही नहीं है।" });
    }
    messages.push({ role: item.role, content: item.content.trim() });
  }
  const apiKey = process.env.AI_GATEWAY_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) return json(res, 503, { error: "AI backend अभी configure नहीं है। सर्वर पर AI_GATEWAY_API_KEY और AI_MODEL सेट करें।" });
  const endpoint = process.env.AI_BASE_URL || "https://ai-gateway.vercel.sh/v1/chat/completions";
  const model = process.env.AI_MODEL || "openai/gpt-4o-mini";
  try {
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "authorization": "Bearer " + apiKey, "content-type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.85,
        max_tokens: 700,
        messages: [{ role: "system", content: character.prompt + " हमेशा उपयोगकर्ता की भाषा में उत्तर दो, सामान्यतः सरल हिंदी में। निजी जानकारी अनावश्यक रूप से मत मांगो और इसे याद रखने का दावा मत करो।" }, ...messages]
      }),
      signal: AbortSignal.timeout(30_000)
    });
    if (!upstream.ok) {
      const detail = (await upstream.text()).slice(0, 500);
      console.error("AI provider error", upstream.status, detail);
      return json(res, 502, { error: "AI सेवा से जवाब नहीं मिला। कृपया थोड़ी देर बाद कोशिश करें।" });
    }
    const result = await upstream.json();
    const reply = result?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) return json(res, 502, { error: "AI सेवा ने खाली जवाब दिया।" });
    return json(res, 200, { reply: reply.trim(), character: character.name, model });
  } catch (error) {
    console.error("AI request failed", error.message);
    return json(res, 502, { error: "AI सेवा से कनेक्शन नहीं हो पाया।" });
  }
}
const server = createServer(async (req, res) => {
  if (req.url === "/api/health" && req.method === "GET") return json(res, 200, { ok: true, service: "family-ai-api", aiConfigured: Boolean(process.env.AI_GATEWAY_API_KEY || process.env.OPENAI_API_KEY) });
  if (req.url === "/api/chat" && req.method === "POST") return handleChat(req, res);
  if (req.url.startsWith("/api/")) return json(res, 404, { error: "API route नहीं मिला।" });
  const pathname = req.url === "/" ? "/index.html" : decodeURIComponent(req.url.split("?")[0]);
  const safePath = path.resolve(ROOT, "." + pathname);
  if (!safePath.startsWith(ROOT + path.sep)) return json(res, 403, { error: "Forbidden" });
  try {
    const content = await readFile(safePath);
    const type = safePath.endsWith(".html") ? "text/html; charset=utf-8" : safePath.endsWith(".js") ? "text/javascript; charset=utf-8" : safePath.endsWith(".webmanifest") ? "application/manifest+json" : safePath.endsWith(".svg") ? "image/svg+xml" : "application/octet-stream";
    res.writeHead(200, { "content-type": type, "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" });
    res.end(content);
  } catch { json(res, 404, { error: "File नहीं मिली।" }); }
});
server.listen(PORT, () => console.log("FAMILY AI server listening on " + PORT));
