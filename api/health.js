let apiPromise;

async function getApi() {
  process.env.FAMILY_AI_FUNCTION = "1";
  apiPromise ||= import("../server.mjs");
  return apiPromise;
}

export default async function handler(req, res) {
  const { handleHealth } = await getApi();
  return handleHealth(req, res);
}
