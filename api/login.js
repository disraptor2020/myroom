import { query, verifyPassword, createSession, readBody, send, handle } from "./_lib.js";

export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const body = await readBody(req);
  const username = String(body.username || "").trim();
  const password = String(body.password || "");
  if (!username || !password) return send(res, 400, { error: "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน" });

  const rows = await query(`SELECT password_hash FROM users WHERE username = $1`, [username]);
  if (!rows.length || !(await verifyPassword(password, rows[0].password_hash))) {
    return send(res, 401, { error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" });
  }
  const cookie = await createSession(username);
  send(res, 200, { username }, { "Set-Cookie": cookie });
});
