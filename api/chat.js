import { handleChat, json } from "../server.mjs";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("allow", "POST");
    return json(res, 405, { error: "यह HTTP method उपलब्ध नहीं है।" });
  }
  return handleChat(req, res);
}
