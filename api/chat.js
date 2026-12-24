let apiPromise;

async function getApi() {
  process.env.FAMILY_AI_FUNCTION = "1";
  apiPromise ||= import("../server.mjs");
  return apiPromise;
}

export default async function handler(req, res) {
  const { handleChat, json } = await getApi();
  if (req.method !== "POST") {
    res.setHeader("allow", "POST");
    return json(res, 405, { error: "यह HTTP method उपलब्ध नहीं है।" });
  }
  return handleChat(req, res);
}
