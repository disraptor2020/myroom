-- Schema สำหรับ Neon Postgres (รันครั้งเดียวตอนตั้งค่า database)
CREATE TABLE IF NOT EXISTS users (
  username      TEXT PRIMARY KEY CHECK (length(trim(username)) > 0),
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  username   TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_username_idx ON sessions(username);

CREATE TABLE IF NOT EXISTS bookings (
  id         BIGSERIAL PRIMARY KEY,
  room_id    SMALLINT NOT NULL CHECK (room_id BETWEEN 1 AND 4),
  date       DATE NOT NULL,
  hour       SMALLINT NOT NULL CHECK (hour BETWEEN 8 AND 16),
  title      TEXT NOT NULL CHECK (length(trim(title)) > 0),
  username   TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (room_id, date, hour)  -- กันจองซ้ำที่ระดับ database
);
CREATE INDEX IF NOT EXISTS bookings_date_idx ON bookings(date);
