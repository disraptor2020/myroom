# myroom — เว็บจองห้องประชุม

เว็บจองห้องประชุม 4 ห้อง: frontend ไฟล์เดียว (`index.html`) + API แบบ serverless บน Vercel (`/api`) + database Neon Postgres

## โครงสร้าง
| ไฟล์ | หน้าที่ |
|---|---|
| `index.html` | หน้าเว็บทั้งหมด (HTML/CSS/JS ธรรมดา) เรียก API ด้วย `fetch` |
| `api/register.js` | สมัครสมาชิก (รหัสผ่าน hash ด้วย scrypt + salt) |
| `api/login.js`, `api/logout.js`, `api/me.js` | login/logout ด้วย session cookie (HttpOnly, 30 วัน) |
| `api/bookings.js` | ดู (`GET ?date=`), จอง (`POST`), ยกเลิก (`DELETE ?id=`) |
| `db/schema.sql` | ตาราง `users`, `sessions`, `bookings` |
| `vercel.json` | ให้ function รันที่ Singapore (`sin1`) ใกล้กับ Neon |

## กฎที่บังคับฝั่ง server
- ต้อง login ก่อนเรียก API การจอง
- จองซ้ำไม่ได้ (UNIQUE `room_id, date, hour` ใน database)
- ยกเลิกได้เฉพาะการจองของตัวเอง
- จองย้อนหลังไม่ได้ (ตัดสินด้วยเวลา `Asia/Bangkok`, เปลี่ยนได้ด้วย `APP_TIMEZONE`)
- ชื่อผู้ใช้ห้ามซ้ำ, ชื่อผู้ใช้ รหัสผ่าน หัวข้อห้ามว่าง

## Deploy บน Vercel
1. รัน `db/schema.sql` ใน Neon SQL Editor (ถ้ายังไม่มีตาราง)
2. Vercel → **Add New → Project** → import repo นี้ (Framework: Other, ไม่ต้องตั้ง build command)
3. ตั้ง Environment Variable `DATABASE_URL` = connection string ของ Neon (แบบ pooled) แล้วกด Deploy

## รันในเครื่อง
```bash
npm install
npx vercel dev   # ต้องมีไฟล์ .env ที่มี DATABASE_URL (ดู .env.example)
```

รายละเอียด requirement เดิมดูที่ [SPEC.md](SPEC.md)
