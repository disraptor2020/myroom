import { getUser, send, handle } from "./_lib.js";

export default handle(async (req, res) => {
  const username = await getUser(req);
  if (!username) return send(res, 401, { error: "ยังไม่ได้เข้าสู่ระบบ" });
  send(res, 200, { username });
});
