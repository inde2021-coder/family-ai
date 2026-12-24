import { handleHealth } from "../server.mjs";

export default function handler(req, res) {
  return handleHealth(req, res);
}
