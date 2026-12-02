# Tour Expense Sheet

เว็บแอปกรอกและกรองรายจ่ายทัวร์ (Date / Detail / Rate / P. Adv / Other / P. Draw) หน้าตาและระบบเดียวกับ Hotel Booking Status Report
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

## สิ่งที่สร้างใน Notion (มี 2 ฐานข้อมูล ใต้หน้าที่คุณเลือก — ไม่แตะหน้าอื่นเลย)

**1) Tour Expense Sheets** — 1 แถว = 1 ชีต (1 ทริป/กรุ๊ป)

| คอลัมน์ | เก็บอะไร |
|---|---|
| Ref (ชื่อหลัก) | เลขที่ เช่น GP-1234 |
| Name | ชื่อลูกค้า/กรุ๊ป |
| Guide, Car, Pax, Remark | ไกด์, รถ/คนขับ, จำนวนคน, หมายเหตุ |
| From, To | วันเริ่ม–วันจบทัวร์ |
| Cash | เงินทดรองที่รับมา (มี comma) |
| SheetId, UpdatedAt, Lines | คอลัมน์ช่วยซิงก์ (ซ่อนได้) |

**2) Tour Expense Lines** — 1 แถว = 1 รายจ่าย

| คอลัมน์ | เก็บอะไร |
|---|---|
| Detail (ชื่อหลัก) | รายละเอียด |
| Date | วันที่ |
| Rate, Advance, Other, Draw | จำนวนเงิน (เลขเต็ม มี comma) — Advance = P. Adv บนหน้าจอ, Draw = P. Draw (หักออก) |

| Note | โน้ต/แท็กของ Other เช่น Tips, Drinking water |
| Note Adv, Note Draw | โน้ตอธิบายของคอลัมน์ P. Adv, P. Draw (เช่น ตั๋วเพิ่ม 200) — Rate ไม่มีโน้ต เพราะมี Detail อยู่แล้ว |
| SheetId, LineId, Order, Hash | คอลัมน์ช่วยซิงก์ (ซ่อนได้) — SheetId บอกว่ารายจ่ายนี้อยู่ชีตไหน |

- ฐานข้อมูลเก่าที่ยังไม่มีคอลัมน์ `Draw` ระบบเพิ่มให้เองตอนกด **Save & test** หรือตอนบันทึกครั้งแรก
- ถ้าเคยสร้างฐานข้อมูลจากเวอร์ชันแรก (มีคอลัมน์ `Group`) ไม่ต้องทำใหม่: กด **Save & test** ในแอป ระบบจะเปลี่ยน `Group` เป็น `Name` และเพิ่ม `Note` ให้เอง
- อยากดูตามแท็กใน Notion: ทำ view ของ Tour Expense Lines แล้ว filter/group ด้วย `Note`

## วิธีใช้งานโดยย่อ
- 1 ชีต = 1 ทริป/กรุ๊ป · 1 แถว = 1 รายจ่าย: Date, Detail, แล้วใส่ตัวเลขใน Rate / Advance / Other
- กด **Enter** ในช่องตัวเลขเพื่อไปแถวถัดไป (แถวสุดท้ายจะเพิ่มแถวใหม่ให้เอง)
- **Save as PDF**: ชื่อไฟล์เป็น `EXS_เดือน_Ref_Name` (เดือนมาจากวันเริ่มทัวร์ เช่น `EXS_11_GP-1234_Smith_family`) · บนมือถือ/แท็บเล็ตใช้กระดาษ **A3** บนคอมใช้ A4
- ตัวเลขเป็นจำนวนเต็ม ไม่มีทศนิยม และขึ้น comma ทุก 3 หลักให้เอง (พิมพ์ 1200 → 1,200)
- ใส่ตัวเลขใน Other แล้วจะมีช่อง **Note / tag** ขึ้นใต้แถว เลือกแท็กสำเร็จรูป (Tips, Drinking water, Emergency parking ...) หรือพิมพ์เองได้ — จัดการแท็กได้ที่ปุ่ม 🏷 Manage note tags
- **P. Draw** ใส่เป็นเลขบวก ระบบหักออกจากยอดรวม (Net total = Rate + P. Adv + Other − P. Draw)
- **Show in PDF**: ติ๊กเลือกคอลัมน์ที่จะให้ปรากฏใน PDF — ซ่อนเฉพาะตอนพิมพ์/Save PDF หน้าจอยังเห็นครบ ยอดรวมใน PDF คำนวณใหม่จากคอลัมน์ที่เห็น (Balance ใน PDF คิดเฉพาะคอลัมน์ที่เห็น คอลัมน์ที่ซ่อนนับเป็น 0)
- ใส่ตัวเลขในคอลัมน์ไหน จะมีช่อง **Note** ของคอลัมน์นั้นขึ้นใต้แถว (P. Adv / Other / P. Draw) พิมพ์อธิบายได้ เช่น P. Adv: ตั๋วเพิ่ม 200 · Other: น้ำมัน 600 — ใน PDF โน้ตจะพิมพ์พร้อมชื่อคอลัมน์ และโน้ตของคอลัมน์ที่ซ่อนจะไม่ถูกพิมพ์
- ปุ่ม Filter: กรองตามคอลัมน์ / ค้นหา Detail และ Note / ช่วงวันที่ — ยอดรวมแสดง All และ Filtered, พิมพ์ PDF เฉพาะแถวที่กรอง
- ☁ ซิงก์อัตโนมัติหลังแก้ไข 5 วินาที, ออฟไลน์ได้ แล้วซิงก์ให้เมื่อออนไลน์
- แก้ชีตเดียวกันจาก 2 เครื่อง: ระบบเก็บฉบับล่าสุดจาก Notion และเก็บฉบับในเครื่องไว้เป็น “(local copy)” ไม่ให้ข้อมูลหาย

## สูตรสรุปยอด
- Net total = Rate + P. Adv + Other − P. Draw (ไม่มี P. Draw จะแสดงเป็น Total expenses)
- ถ้ากรอก "Cash advance received": Balance = เงินที่รับ − P. Adv − Other (ไม่รวม P. Draw)
  (ปรับสูตรได้ที่ฟังก์ชัน `summary()` ใน `index.html`)

## ข้อจำกัดที่ควรรู้
- Notion จำกัดประมาณ 3 request/วินาที: ชีตใหม่ที่มี 40 แถวใช้เวลาซิงก์ครั้งแรกราว 15–20 วินาที หลังจากนั้นส่งเฉพาะแถวที่เปลี่ยน
- ตั้ง `APP_PASSCODE` เสมอ ไม่เช่นนั้นใครที่รู้ลิงก์ก็อ่าน/เขียนข้อมูลได้

## ประวัติการแก้ไข
ดูรายการเปลี่ยนแปลงทุกเวอร์ชัน (ภาษาอังกฤษ) ที่ [CHANGELOG.md](CHANGELOG.md)
