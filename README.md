# Tour Expense Sheet

เว็บแอปกรอกและกรองรายจ่ายทัวร์ (Date / Detail / Rate / Advance / Other) หน้าตาและระบบเดียวกับ Hotel Booking Status Report
บันทึกในเครื่องทันที และคัดลอกไปเก็บใน Notion อัตโนมัติ ใช้ได้ทั้งมือถือและคอมพิวเตอร์

## ไฟล์ในโปรเจกต์

| ไฟล์ | หน้าที่ |
|---|---|
| `index.html` | หน้าเว็บทั้งหมด (ไฟล์เดียว) |
| `notion-core.js` | ตัวกลางคุยกับ Notion (เก็บ token ไว้ฝั่งเซิร์ฟเวอร์) |
| `functions/api/[[path]].js` | ตัวเรียก `notion-core.js` บน Cloudflare Pages |
| `server.js` + `package.json` | ตัวเรียกเดียวกัน สำหรับรันบนเครื่อง / เซิร์ฟเวอร์ Node |
| `.env.example` | ตัวอย่างค่าที่ต้องตั้ง |

## ตอบคำถาม: เปิดหน้าเว็บบน GitHub ได้ไหม

- **ได้ แต่เฉพาะหน้าเว็บ** — GitHub Pages โฮสต์ได้แค่ไฟล์สำเร็จรูป (`index.html`) ไม่มีที่ให้เก็บ Notion token
- **เบราว์เซอร์เรียก Notion API ตรง ๆ ไม่ได้** (Notion บล็อก CORS และห้ามเอา token ไปไว้ในหน้าเว็บ)
- ดังนั้นต้องมี "ตัวกลาง" เล็ก ๆ ถือ token — โปรเจกต์นี้ทำไว้ให้แล้ว (`notion-core.js`)

### วิธีที่แนะนำ: Cloudflare Pages (เหมือน Hotel Contract Database)
1. อัปโหลดทั้งโฟลเดอร์ขึ้น GitHub repo ใหม่ (ห้ามอัปโหลดไฟล์ `.env`)
2. Cloudflare → Workers & Pages → Create → Pages → Connect to Git → เลือก repo
   Build command: *(เว้นว่าง)* · Output directory: `/`
3. Settings → Variables and Secrets ใส่ 4 ค่า:
   `NOTION_EXP_KEY`, `NOTION_EXP_SHEETS_DB`, `NOTION_EXP_LINES_DB`, `APP_PASSCODE`
4. เปิด `https://ชื่อโปรเจกต์.pages.dev` → ⚙ Notion settings → ใส่ passcode → Save & test

### ทางเลือก: หน้าเว็บอยู่ GitHub Pages, ตัวกลางอยู่ Cloudflare
- เปิด GitHub Pages ให้ `index.html`
- ใน ⚙ Notion settings ใส่ "Server address" = `https://ชื่อโปรเจกต์.pages.dev`
- ตั้ง `ALLOWED_ORIGIN` = `https://ชื่อคุณ.github.io` บน Cloudflare (จะจำกัดให้เรียกได้เฉพาะเว็บนี้)

### ทางเลือก: รันในเครื่อง
```
npm install
cp .env.example .env     # แล้วแก้ค่าในไฟล์
npm start                # เปิด http://localhost:3000
```
ใช้บนมือถือผ่านวง Wi-Fi เดียวกันได้ที่ `http://IP-ของเครื่อง:3000`

## ตั้งค่า Notion (ครั้งเดียว)
1. https://www.notion.so/profile/integrations → New integration → คัดลอก **Internal Integration Secret** ใส่ `NOTION_EXP_KEY`
   (แนะนำสร้าง integration ใหม่แยกจากของ Hotel / Tour contract)
2. สร้างหน้าว่างใน Notion 1 หน้า → ••• → Connections → เลือก integration นั้น
3. เปิดเว็บ → ⚙ Notion settings → ส่วน "First time only" วางลิงก์หน้านั้น → Create
   ระบบจะสร้างฐานข้อมูล 2 ตัวให้ (`Tour Expense Sheets`, `Tour Expense Lines`) แล้วแสดง ID 2 ค่า
4. เอา ID ไปใส่ `NOTION_EXP_SHEETS_DB` และ `NOTION_EXP_LINES_DB` แล้ว redeploy

> ถ้าอยากสร้างฐานข้อมูลเอง: ตัวหัวข้อ (title) ชื่อ `Ref` / `Detail` ตามลำดับ และคอลัมน์ตามนี้
> Sheets: SheetId, Group, Guide, Car, Pax (text) · From, To (date) · Cash, UpdatedAt, Lines (number) · Remark (text)
> Lines: SheetId, LineId, Hash (text) · Date (date) · Rate, Advance, Other, Order (number)

## วิธีใช้งานโดยย่อ
- 1 ชีต = 1 ทริป/กรุ๊ป · 1 แถว = 1 รายจ่าย: Date, Detail, แล้วใส่ตัวเลขใน Rate / Advance / Other
- กด **Enter** ในช่องตัวเลขเพื่อไปแถวถัดไป (แถวสุดท้ายจะเพิ่มแถวใหม่ให้เอง)
- ปุ่ม Filter: กรองตามคอลัมน์ / ค้นหา Detail / ช่วงวันที่ — ยอดรวมแสดง All และ Filtered, พิมพ์ PDF เฉพาะแถวที่กรอง
- ☁ ซิงก์อัตโนมัติหลังแก้ไข 5 วินาที, ออฟไลน์ได้ แล้วซิงก์ให้เมื่อออนไลน์
- แก้ชีตเดียวกันจาก 2 เครื่อง: ระบบเก็บฉบับล่าสุดจาก Notion และเก็บฉบับในเครื่องไว้เป็น “(local copy)” ไม่ให้ข้อมูลหาย

## สูตรสรุปยอด
- Total expenses = Rate + Advance + Other
- ถ้ากรอก "Cash advance received": Balance = เงินที่รับ − Advance − Other
  (ปรับสูตรได้ที่ฟังก์ชัน `summary()` ใน `index.html`)

## ข้อจำกัดที่ควรรู้
- Notion จำกัดประมาณ 3 request/วินาที: ชีตใหม่ที่มี 40 แถวใช้เวลาซิงก์ครั้งแรกราว 15–20 วินาที หลังจากนั้นส่งเฉพาะแถวที่เปลี่ยน
- ตั้ง `APP_PASSCODE` เสมอ ไม่เช่นนั้นใครที่รู้ลิงก์ก็อ่าน/เขียนข้อมูลได้
