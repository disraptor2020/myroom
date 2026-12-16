import { query, hashPassword, readBody, send, handle } from "./_lib.js";

export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const body = await readBody(req);
  const username = String(body.username || "").trim();
  const password = String(body.password || "");
  if (!username || !password) return send(res, 400, { error: "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน" });
  if (username.length > 50) return send(res, 400, { error: "ชื่อผู้ใช้ยาวเกินไป (ไม่เกิน 50 ตัวอักษร)" });

  const hash = await hashPassword(password);
  const rows = await query(
    `INSERT INTO users (username, password_hash) VALUES ($1, $2) ON CONFLICT (username) DO NOTHING RETURNING username`,
    [username, hash]
  );
  if (!rows.length) return send(res, 409, { error: "ชื่อผู้ใช้นี้ถูกใช้แล้ว" });
  send(res, 201, { ok: true });
});
