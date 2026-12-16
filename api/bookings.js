import { query, getUser, readBody, getQuery, send, handle, TZ } from "./_lib.js";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default handle(async (req, res) => {
  const user = await getUser(req);
  if (!user) return send(res, 401, { error: "กรุณาเข้าสู่ระบบ" });

  // GET /api/bookings?date=YYYY-MM-DD
  if (req.method === "GET") {
    const { date } = getQuery(req);
    if (!DATE_RE.test(date || "")) return send(res, 400, { error: "วันที่ไม่ถูกต้อง" });
    const rows = await query(
      `SELECT id::text AS id, room_id AS "roomId", to_char(date, 'YYYY-MM-DD') AS date, hour, title, username
         FROM bookings WHERE date = $1 ORDER BY hour, room_id`,
      [date]
    );
    const now = await query(
      `SELECT to_char(now() AT TIME ZONE $1, 'YYYY-MM-DD"T"HH24:MI:SS') AS now`, [TZ]
    );
    return send(res, 200, { bookings: rows, serverNow: now[0].now, timezone: TZ });
  }

  // POST /api/bookings { roomId, date, hour, title }
  if (req.method === "POST") {
    const body = await readBody(req);
    const roomId = Number(body.roomId);
    const hour = Number(body.hour);
    const date = String(body.date || "");
    const title = String(body.title || "").trim();
    if (!Number.isInteger(roomId) || roomId < 1 || roomId > 4) return send(res, 400, { error: "ห้องไม่ถูกต้อง" });
    if (!Number.isInteger(hour) || hour < 8 || hour > 16) return send(res, 400, { error: "ช่วงเวลาไม่ถูกต้อง" });
    if (!DATE_RE.test(date)) return send(res, 400, { error: "วันที่ไม่ถูกต้อง" });
    if (!title) return send(res, 400, { error: "กรุณากรอกหัวข้อการประชุม" });
    if (title.length > 200) return send(res, 400, { error: "หัวข้อยาวเกินไป (ไม่เกิน 200 ตัวอักษร)" });

    // จองย้อนหลังไม่ได้: เวลาเริ่มของช่องต้องอยู่หลังเวลาปัจจุบัน (ตามเขตเวลาของบริษัท)
    const past = await query(
      `SELECT ($1::date + make_time($2::int, 0, 0)) <= (now() AT TIME ZONE $3) AS past`,
      [date, hour, TZ]
    );
    if (past[0].past) return send(res, 400, { error: "ไม่สามารถจองย้อนหลังได้" });

    const rows = await query(
      `INSERT INTO bookings (room_id, date, hour, title, username) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (room_id, date, hour) DO NOTHING
       RETURNING id::text AS id, room_id AS "roomId", to_char(date, 'YYYY-MM-DD') AS date, hour, title, username`,
      [roomId, date, hour, title, user]
    );
    if (!rows.length) return send(res, 409, { error: "ช่องนี้ถูกจองแล้ว" });
    return send(res, 201, { booking: rows[0] });
  }

  // DELETE /api/bookings?id=123
  if (req.method === "DELETE") {
    const { id } = getQuery(req);
    if (!/^\d+$/.test(id || "")) return send(res, 400, { error: "รหัสการจองไม่ถูกต้อง" });
    const rows = await query(`SELECT username FROM bookings WHERE id = $1`, [id]);
    if (!rows.length) return send(res, 404, { error: "ไม่พบการจองนี้" });
    if (rows[0].username !== user) return send(res, 403, { error: "ยกเลิกได้เฉพาะการจองของตัวเอง" });
    await query(`DELETE FROM bookings WHERE id = $1 AND username = $2`, [id, user]);
    return send(res, 200, { ok: true });
  }

  send(res, 405, { error: "Method not allowed" });
});
