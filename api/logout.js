import { destroySession, send, handle } from "./_lib.js";

export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const cookie = await destroySession(req);
  send(res, 200, { ok: true }, { "Set-Cookie": cookie });
});
