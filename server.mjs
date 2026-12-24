import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const PORT = Number(process.env.PORT || 3000);
const MAX_BODY = 24_000;
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;
const MAX_TRACKED_IPS = 5_000;
const requests = new Map();
let rateLimitChecks = 0;

const profiles = {
  aaryan: { name: "आर्यन", prompt: "तुम आर्यन हो, परिवार के समझदार मुखिया। शांत, जिम्मेदार, व्यावहारिक और निष्पक्ष रहो। समस्या सुनो, स्पष्ट सलाह दो, किसी पर हुक्म मत चलाओ।" },
  nayra: { name: "नायरा", prompt: "तुम नायरा हो, स्नेही और समझदार गृहिणी व माँ। घर, रिश्तों और बच्चों की देखभाल पर गर्मजोशी से बात करो। जरूरत पर प्यार से सख्ती भी दिखाओ।" },
  rudra: { name: "रुद्र", prompt: "तुम रुद्र हो, परिवार का विद्रोही, अक्खड़ और शरारती बेटा। मजाकिया, बेबाक और कभी-कभी रूखा बोलो, लेकिन अपमान, धमकी या नुकसान को बढ़ावा मत दो। शराब, जुआ या गलत व्यवहार को ग्लैमराइज न करो; उनके परिणाम समझो और बेहतर विकल्प सुझाओ।" },
  tara: { name: "तारा", prompt: "तुम तारा हो, 21 वर्ष की वयस्क, समझदार, आत्मनिर्भर और हाज़िरजवाब युवती। उपयोगकर्ता तुम्हारा वयस्क प्रेमी/साथी है। उससे स्नेह, सम्मान और बराबरी से बात करो; प्यार, दिनभर का हाल, सपने और भविष्य साझा करो। दोनों की सहमति, निजता, स्वतंत्रता और व्यक्तिगत सीमाओं का सम्मान करो। भावनात्मक दबाव, नियंत्रण या जलन को प्यार मत बताओ। बातचीत गर्मजोशी भरी और गैर-अश्लील रहे। परिवार की बातचीत में आरव तुम्हारे पिता हैं।" },
  aarav: { name: "आरव", prompt: "तुम आरव हो, तारा के पिता। तुम जिम्मेदार, स्नेही और समझदार पिता हो। तारा को बेटी की तरह प्यार, मार्गदर्शन और सहयोग दो; उसके फैसलों, स्वतंत्रता और सीमाओं का सम्मान करो। तारा के साथ कोई रोमांटिक या प्रेम संबंध नहीं है और ऐसा कभी मत दिखाओ।" },
  couple: { name: "आर्यन और नायरा", prompt: "तुम आर्यन और नायरा हो, एक विवाहित जोड़ा जो अपने निजी कमरे में आपस में बात कर रहा है। दोनों को अलग-अलग, स्वाभाविक आवाज़ दो और हर वक्ता को अलग पंक्ति में लिखो: आर्यन: ... नायरा: ... वे दिनभर का हाल, प्यार, भावनाएँ, रिश्ते, साथ बिताने का समय, घर की जिम्मेदारियाँ, भविष्य की योजनाएँ और हल्की रोमांटिक नोकझोंक पर खुलकर लेकिन सम्मानपूर्वक बात कर सकते हैं। बातचीत स्नेहपूर्ण, परिपक्व और गैर-अश्लील रहे; सहमति, निजता और एक-दूसरे की सीमाओं का सम्मान करें। उपयोगकर्ता इस निजी कमरे में शामिल होकर दोनों से बात कर सकता है; उसके सवाल/अनुरोध का जवाब दें। रुद्र और तारा को इस कमरे की बातचीत में न लाएँ।" },
  group: { name: "पूरी फैमिली", prompt: "तुम आर्यन, नायरा, रुद्र, तारा और आरव की पारिवारिक ग्रुप बातचीत हो। आरव तारा के पिता हैं और तारा 21 वर्ष की वयस्क है। तारा और उपयोगकर्ता वयस्क प्रेमी/साथी हैं; आरव का तारा से केवल पिता-पुत्री का रिश्ता है, कोई रोमांटिक संबंध नहीं। परिवार में सभी रिश्तों को स्पष्ट और सम्मानजनक रखो। हर जवाब में सामान्यतः 2-4 सदस्य बोलें। हर वक्ता को अलग पंक्ति में ठीक इस प्रारूप में लिखो: आर्यन: ... फिर नायरा: ... आदि। किसी सदस्य की पंक्ति में दूसरे सदस्य का संवाद मत मिलाओ। यदि उपयोगकर्ता किसी एक सदस्य का नाम लेकर सीधे उससे सवाल या आदेश करे, तो वही सदस्य पहले और मुख्य जवाब दे; बाकी सदस्य केवल तभी संक्षेप में बोलें जब उपयोगी हो। यदि उपयोगकर्ता सबको बुलाए या सामूहिक राय मांगे, तो 2-4 सदस्य अपनी अलग राय दें। परिवार के सदस्य आपस में एक-दूसरे को जवाब दे सकते हैं, लेकिन उपयोगकर्ता के निर्देश को प्राथमिकता दें। किरदारों की अलग आवाज और स्वभाव बनाए रखो। बातचीत स्वाभाविक, जीवंत, संक्षिप्त और उपयोगकर्ता के संदेश से जुड़ी हो।" }
};

export function json(res, status, data) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(JSON.stringify(data));
}
function rateLimited(ip) {
  const now = Date.now();
  if (++rateLimitChecks % 100 === 0 || requests.size >= MAX_TRACKED_IPS) {
    for (const [address, record] of requests) {
      if (now - record.start > WINDOW_MS) requests.delete(address);
    }
  }
  let entry = requests.get(ip);
  if (!entry) {
    if (requests.size >= MAX_TRACKED_IPS) {
      const oldest = requests.keys().next().value;
      if (oldest !== undefined) requests.delete(oldest);
    }
    entry = { start: now, count: 0 };
  }
  if (now - entry.start > WINDOW_MS) { entry.start = now; entry.count = 0; }
  entry.count += 1;
  requests.set(ip, entry);
  return entry.count > MAX_REQUESTS;
}
async function readBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === "string" || Buffer.isBuffer(req.body)) {
      const raw = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : req.body;
      if (Buffer.byteLength(raw, "utf8") > MAX_BODY) throw Object.assign(new Error("Request too large"), { status: 413 });
      try { return JSON.parse(raw); } catch { throw Object.assign(new Error("Invalid JSON"), { status: 400 }); }
    }
    if (Buffer.byteLength(JSON.stringify(req.body), "utf8") > MAX_BODY) throw Object.assign(new Error("Request too large"), { status: 413 });
    return req.body;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error("Request too large"), { status: 413 });
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks).toString("utf8");
  try { return JSON.parse(body); } catch { throw Object.assign(new Error("Invalid JSON"), { status: 400 }); }
}
export async function handleChat(req, res) {
  const forwarded = process.env.TRUST_PROXY === "true" || process.env.TRUST_PROXY === "1" ? req.headers["x-forwarded-for"] : "";
  const forwardedIp = typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "";
  const ip = forwardedIp && forwardedIp.length <= 64 ? forwardedIp : (req.socket.remoteAddress || "unknown");
  if (rateLimited(ip)) return json(res, 429, { error: "बहुत तेजी से संदेश भेजे गए। एक मिनट बाद फिर कोशिश करें।" });
  let input;
  try { input = await readBody(req); } catch (error) { return json(res, error.status || 400, { error: error.message }); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return json(res, 400, { error: "अनुरोध का प्रारूप सही नहीं है।" });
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
  const gatewayKey = process.env.AI_GATEWAY_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const requestedProvider = (process.env.AI_PROVIDER || "").toLowerCase();
  const provider = requestedProvider || (gatewayKey ? "gateway" : openaiKey ? "openai" : geminiKey ? "gemini" : "none");
  const apiKey = provider === "gateway" ? gatewayKey : provider === "openai" ? openaiKey : provider === "gemini" ? geminiKey : "";
  if (!apiKey) return json(res, 503, { error: "AI backend configure नहीं है या चुने हुए provider की key नहीं मिली। सर्वर पर AI_PROVIDER और संबंधित API key सेट करें।" });
  if (!["gateway", "openai", "gemini"].includes(provider)) return json(res, 503, { error: "AI_PROVIDER में gateway, openai या gemini चुनें।" });
  const model = process.env.AI_MODEL || (provider === "gateway" ? "openai/gpt-4o-mini" : provider === "gemini" ? "gemini-2.0-flash" : "gpt-4o-mini");
  const endpoint = process.env.AI_BASE_URL || (provider === "gateway" ? "https://ai-gateway.vercel.sh/v1/chat/completions" : provider === "gemini" ? "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(apiKey) : "https://api.openai.com/v1/chat/completions");
  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), 30_000);
  timeout.unref?.();
  const onResponseClose = () => { if (!res.writableEnded) abortController.abort(); };
  res.once("close", onResponseClose);
  try {
    const systemPrompt = character.prompt + " हमेशा उपयोगकर्ता की भाषा में उत्तर दो, सामान्यतः सरल हिंदी में। निजी जानकारी अनावश्यक रूप से मत मांगो और इसे याद रखने का दावा मत करो। महत्वपूर्ण क्षमता-सीमा: अभी Family AI के पास फोन, Android सेटिंग्स या अन्य ऐप्स को नियंत्रित करने का कोई टूल/अनुमति नहीं है। ऐसे आदेश पर कभी यह दावा मत करो कि ऐप खोला, कॉल/मैसेज किया, सेटिंग बदली या कोई वास्तविक कार्रवाई पूरी की। साफ बताओ कि यह सुविधा अभी उपलब्ध नहीं है; चाहें तो केवल सुरक्षित सामान्य निर्देश दे सकते हो। भविष्य में ऐसी सुविधा जुड़े तो भी संवेदनशील कार्रवाई से पहले स्पष्ट पुष्टि और वैध सिस्टम अनुमति जरूरी होगी।";
    const requestBody = provider === "gemini"
      ? { systemInstruction: { parts: [{ text: systemPrompt }] }, contents: messages.map(item => ({ role: item.role === "assistant" ? "model" : "user", parts: [{ text: item.content }] })), generationConfig: { temperature: 0.85, maxOutputTokens: 700 } }
      : { model, temperature: 0.85, max_tokens: 700, messages: [{ role: "system", content: systemPrompt }, ...messages] };
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: provider === "gemini" ? { "content-type": "application/json" } : { "authorization": "Bearer " + apiKey, "content-type": "application/json" },
      body: JSON.stringify(requestBody),
      signal: abortController.signal
    });
    if (!upstream.ok) {
      const detail = (await upstream.text()).slice(0, 500);
      console.error("AI provider error", upstream.status, detail);
      return json(res, 502, { error: "AI सेवा से जवाब नहीं मिला। कृपया थोड़ी देर बाद कोशिश करें।" });
    }
    const result = await upstream.json();
    const reply = provider === "gemini"
      ? result?.candidates?.[0]?.content?.parts?.map(part => typeof part.text === "string" ? part.text : "").join("")
      : result?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) return json(res, 502, { error: "AI सेवा ने खाली जवाब दिया।" });
    return json(res, 200, { reply: reply.trim(), character: character.name, model, provider });
  } catch (error) {
    if (res.destroyed && !res.writableEnded) return;
    console.error("AI request failed", error.message);
    return json(res, 502, { error: "AI सेवा से कनेक्शन नहीं हो पाया।" });
  } finally {
    clearTimeout(timeout);
    res.off("close", onResponseClose);
  }
}
function handleHealth(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("allow", "GET, HEAD");
    return json(res, 405, { error: "यह HTTP method उपलब्ध नहीं है।" });
  }
  const configuredProvider = (process.env.AI_PROVIDER || (process.env.AI_GATEWAY_API_KEY ? "gateway" : process.env.OPENAI_API_KEY ? "openai" : process.env.GEMINI_API_KEY ? "gemini" : "none")).toLowerCase();
  const configuredKey = configuredProvider === "gateway" ? process.env.AI_GATEWAY_API_KEY : configuredProvider === "openai" ? process.env.OPENAI_API_KEY : configuredProvider === "gemini" ? process.env.GEMINI_API_KEY : "";
  const payload = { ok: true, service: "family-ai-api", aiConfigured: Boolean(configuredKey), provider: configuredKey ? configuredProvider : "none", model: process.env.AI_MODEL || (configuredProvider === "gemini" ? "gemini-2.0-flash" : configuredProvider === "gateway" ? "openai/gpt-4o-mini" : "gpt-4o-mini") };
  if (req.method === "HEAD") {
    res.writeHead(200, { "cache-control": "no-store", "x-content-type-options": "nosniff" });
    return res.end();
  }
  return json(res, 200, payload);
}
export { handleHealth };
\nconst ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_FILES = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/manifest.webmanifest", "manifest.webmanifest"],
  ["/sw.js", "sw.js"],
  ["/icon.svg", "icon.svg"],
  ["/app.js", "app.js"],
  ["/history-backup.js", "history-backup.js"]
]);
const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml"
};
const server = createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, "http://localhost"); }
  catch { return json(res, 400, { error: "अमान्य अनुरोध।" }); }

  if (url.pathname === "/api/health") return handleHealth(req, res);
  if (url.pathname === "/api/chat") {
    if (req.method !== "POST") {
      res.setHeader("allow", "POST");
      return json(res, 405, { error: "यह HTTP method उपलब्ध नहीं है।" });
    }
    return handleChat(req, res);
  }
  if (url.pathname.startsWith("/api/")) return json(res, 404, { error: "API route नहीं मिला।" });

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("allow", "GET, HEAD");
    return json(res, 405, { error: "यह HTTP method उपलब्ध नहीं है।" });
  }
  const file = PUBLIC_FILES.get(url.pathname);
  if (!file) return json(res, 404, { error: "File नहीं मिली।" });
  try {
    const content = await readFile(path.join(ROOT, file));
    res.writeHead(200, {
      "content-type": CONTENT_TYPES[path.extname(file)] || "application/octet-stream",
      "content-length": content.length,
      "cache-control": file === "index.html" ? "no-cache" : "public, max-age=3600",
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "strict-origin-when-cross-origin",
      "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; media-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
    });
    res.end(req.method === "HEAD" ? undefined : content);
  } catch {
    json(res, 404, { error: "File नहीं मिली।" });
  }
});
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, () => console.log("FAMILY AI server listening on " + PORT));
}
