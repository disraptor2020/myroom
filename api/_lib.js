// Shared helpers for the API routes. Files starting with "_" are not exposed as routes on Vercel.
import crypto from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(crypto.scrypt);
export const TZ = process.env.APP_TIMEZONE || "Asia/Bangkok";
const SESSION_DAYS = 30;
const COOKIE = "myroom_session";

// ---------- database ----------
// Neon URLs use the serverless HTTP driver; any other Postgres URL (local dev/tests) uses `pg`.
let _query;
export async function query(text, params = []) {
  if (!_query) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    if (url.includes("neon.tech")) {
      const { neon } = await import("@neondatabase/serverless");
      const sql = neon(url);
      _query = (t, p) => sql.query(t, p);
    } else {
      const { default: pg } = await import("pg");
      const pool = new pg.Pool({ connectionString: url, max: 3 });
      _query = async (t, p) => (await pool.query(t, p)).rows;
    }
  }
  return _query(text, params);
}

// ---------- passwords (scrypt, salted) ----------
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}
export async function verifyPassword(password, stored) {
  const [scheme, saltHex, keyHex] = String(stored).split("$");
  if (scheme !== "scrypt" || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const key = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
  return crypto.timingSafeEqual(key, expected);
}

// ---------- http helpers ----------
export function send(res, status, data, headers = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(data));
}

export async function readBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === "string") {
      try { return JSON.parse(req.body); } catch { return {}; }
    }
    return req.body || {};
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); } catch { return {}; }
}

export function getQuery(req) {
  return Object.fromEntries(new URL(req.url, "http://localhost").searchParams);
}

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function cookieHeader(value, maxAge) {
  const secure = process.env.INSECURE_COOKIES === "1" ? "" : "; Secure";
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

// ---------- sessions ----------
export async function createSession(username) {
  const token = crypto.randomBytes(32).toString("base64url");
  await query(
    `INSERT INTO sessions (token, username, expires_at) VALUES ($1, $2, now() + ($3 || ' days')::interval)`,
    [token, username, String(SESSION_DAYS)]
  );
  return cookieHeader(token, SESSION_DAYS * 86400);
}

export async function getUser(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token) return null;
  const rows = await query(`SELECT username FROM sessions WHERE token = $1 AND expires_at > now()`, [token]);
  return rows[0]?.username || null;
}

export async function destroySession(req) {
  const token = parseCookies(req)[COOKIE];
  if (token) await query(`DELETE FROM sessions WHERE token = $1`, [token]);
  return cookieHeader("", 0);
}

export function handle(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      console.error(err);
      send(res, 500, { error: "เกิดข้อผิดพลาดของระบบ กรุณาลองใหม่" });
    }
  };
}
