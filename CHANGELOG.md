# Changelog

All notable changes to **Tour Expense Sheet** are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [1.3.1] - 2026-12-02

### Fixed
- **Save as PDF lost the light row stripes** that are visible on screen. Every second row is tinted again in the PDF.

### Changed
- **Thin column dividers** between the amount columns (Rate, P. Adv, Other, P. Draw) and slightly darker row lines in the PDF, so the numbers are easier to follow across the page. Dividers follow the **Show in PDF** choice (hidden columns have none).

### Upgrade notes
- Only `index.html` changed in behaviour. No Notion changes.

### Known issues
- The column dividers are drawn on the amount line of each row, so they pause under a row's note line.
- The date, page number and web address printed at the top and bottom of the PDF come from the browser's print dialog. Turn off **Headers and footers** there to remove them.

## [1.3.0] - 2026-12-02

### Added
- **A note under P. Adv, Other and P. Draw.** (Rate has no note because the Detail column already describes it.) As soon as a row has an amount in one of these columns, a labelled note box for that column appears under the row (for example `P. Adv: extra ticket 200`, `Other: fuel 600`). The tag suggestions, the tag manager and Thai / English text work in all of them. The original note under Other keeps working and keeps its data.
- The text filter and the sidebar search look inside all notes.
- **PDF:** every note is printed with its column name, and only on rows that have one. Notes follow the **Show in PDF** choice: the note of a hidden column is not printed, while the screen still shows every note.
- **Notion:** two new text columns in *Tour Expense Lines*: `Note Adv`, `Note Draw` (the existing `Note` column still holds the note of Other). Existing databases are upgraded automatically on **Save & test** or on the first save.
- Tests: column notes round-trip through Notion, hash stability for rows without the new notes, notes in the PDF with and without hidden columns, mobile layout.

### Changed
- On phones the note boxes stack full-width under the amounts with a small column label.
- Sidebar "Manage note tags" now describes the tags as notes under the amounts.

### Upgrade notes
1. Deploy the new files. No new variables are needed.
2. Press **Save & test** once in **Notion settings** (adds `Note Adv`, `Note Draw`; it also happens on the first save).
3. Existing sheets are unchanged; rows without the new notes are not rewritten on the first sync.

### Impacts / known issues
- A column note is part of the row: a row that only has a note (no amount, no detail) still counts as filled and is printed and synced.
- A note box appears only when its column has an amount or already contains text. Clear the amount and the note text to make it disappear.
- If a `Note Rate` column was created by a test build, it is not used and can be deleted in Notion.
- Notes are plain text and are hidden from the PDF only through the **Show in PDF** switch of their column; numbers typed inside a note or in Detail are always printed when that column is shown.
- The Thai "How to use" text still mentions the note only under Other; edit it in `index.html` if you want it to match.

## [1.2.0] - 2026-12-01

### Added
- **New amount column "P. Draw" (Personal Draw).** Type a positive number (for example `500`); it is shown as `-500` in the summary and is **subtracted** from the total: `Net total = Rate + P. Adv + Other - P. Draw`. It has its own filter chip, filtered totals, Notion column and JSON backup field.
- **PDF privacy mode ("Show in PDF").** A row of checkboxes above the sheet (Rate, P. Adv, Other, P. Draw) decides which columns appear in the printed / saved PDF. Hiding happens **only on paper**: the screen always shows every column and the real totals.
  - A hidden column disappears from the table and from the summary, and the net total in the PDF is recomputed from the visible columns only, so the document adds up for the reader.
  - The note / tag line is hidden together with Other.
  - **Balance** follows the visible columns: a hidden column counts as 0 (for example with Other hidden, the PDF shows `Balance (cash - P. Adv)`), so the figures on paper add up. The screen keeps `cash - P. Adv - Other`.
  - The label reads **Net total** when a P. Draw amount is included, otherwise **Total expenses** (older sheets print exactly as before).
  - The choice is remembered per device (browser) and a warning is shown while any column is hidden.
- **Notion:** new `Draw` number column (comma format) in *Tour Expense Lines*. Databases created by earlier versions are upgraded automatically: the column is added on **Save & test** and, as a safety net, the first time an upgraded app saves a sheet.
- Tests: Draw round-trip, unchanged-row hash stability, self-healing schema, and a PDF text check proving that hidden values, labels, notes, cash and balance never reach the PDF.

### Changed
- The label **Advance** is now **P. Adv** everywhere on screen and in the PDF. The data field and the Notion column are still called `Advance`, so nothing has to be renamed.
- The sheet is wider on screen (240 mm instead of 210 mm) to fit four amount columns. On phones each expense card shows the four amounts in a 2 x 2 grid. The PDF layout adapts to the number of visible columns.
- Line hash only includes Draw when it is used, so existing rows are **not** rewritten on the first sync after the upgrade.

### Upgrade notes
1. Deploy the new files; no new variables are needed.
2. Open the site and press **Save & test** once in **Notion settings** (adds the `Draw` column; it also happens automatically on the first save).
3. Existing sheets are unchanged: with no P. Draw amounts, every total is identical to 1.1.2.

### Impacts / known issues
- **PDF file name is unchanged** (`EXS_MM_REF_NAME`). The same name is used for an internal (all columns) and an external (some hidden) PDF, so check the "Hidden in the PDF only" warning before sending. If `MM` is empty (no tour start date) the name starts with `EXS_REF_NAME`.
- Hiding covers amount columns only. Text typed in **Detail** or in a note is always printed, and a row whose only amount was in a hidden column still prints with its Date and Detail.
- **Balance** is `cash - P. Adv - Other` on the visible columns; P. Draw is not part of it. Say so if P. Draw should reduce the balance as well.
- The "Show in PDF" choice is a per-device setting and is not stored in Notion.
- The Thai "How to use" text still says "Rate / Advance / Other"; edit it in `index.html` if you want it to match.

## [1.1.2] - 2026-11-30

### Changed
- Sheet titles in the sidebar list now read `EXS : REF_MM_YY`, for example `EXS : 0914_11_26`. `MM` is the month of the tour start date and `YY` is the two-digit year of the header Date under Ref. Empty parts are left out, and the Name field is used when Ref is empty.
- The "How to use" help panel is now written in Thai.

## [1.1.0] - 2026-11-30

### Added
- **Note / tag for the Other column.** As soon as a row has an Other amount, a `# Note / tag` line appears under it. Pick a ready-made tag (Tips, Drinking water, Emergency parking, Toll, Gift, Others) or type free text.
- **Manage note tags** button in the sidebar (add, rename, delete, bulk-add tags). Tags are included in the JSON backup and restored on import.
- The text filter and the sidebar search now also look inside notes.
- Notes are printed in the PDF, only on rows that actually have one.
- **Notion:** new `Note` column in *Tour Expense Lines*. Money columns (`Rate`, `Advance`, `Other`, `Cash`) are created with comma number formatting. Databases are created with the user-facing columns first and the sync helper columns last.
- **Notion:** automatic schema upgrade. Pressing **Save & test** on a database created by 1.0.0 renames `Group` to `Name` and adds `Note`; nothing needs to be recreated by hand.
- **Save as PDF on phones and tablets uses A3 paper**; computers keep A4. The paper size is applied right before printing.
- `CHANGELOG.md` and `.gitignore` (keeps `.env` and `node_modules/` out of the repository).

### Changed
- **PDF file name format** is now `EXS_MM_REF_NAME` (was `ExpenseSheet_REF_MM`), for example `EXS_11_GP-1234_Smith_family`. `MM` is the month of the tour start date, `REF` is the Ref field and `NAME` is the Name field (first 40 characters). Spaces become `_`, characters that are illegal in file names are removed, and empty parts are left out.
- The "Customer / Group" field is now called **Name** (Notion column `Group` is now `Name`).
- **Amounts are whole numbers with thousand separators** (`1200` is shown as `1,200`). The decimal point cannot be typed, pasted decimals are dropped (`1,200.50` becomes `1,200`), and decimals found in older data are rounded when the sheet is opened. Totals, balance and PDF follow the same format.
- Mobile number keyboard (`inputmode="numeric"`) for all amount fields.

### Fixed
- A sheet saved without a Ref came back from Notion with the literal text `(blank)` as its Ref on another device. Empty Ref values are now restored as empty.

### Upgrade notes
1. Deploy the new files. No new Cloudflare / server variables are required.
2. Open the site, go to **Notion settings** and press **Save & test** once. This upgrades the existing Notion databases (`Group` to `Name`, adds `Note`).
3. Do not change the type of the `Note` column in Notion; the app writes it as plain text.

### Known limitations
- Paper size is requested through the CSS `@page` rule. Chrome (desktop and Android) honours it; iOS Safari may ignore it and save on its default paper size.
- Notion limits the API to about 3 requests per second, so the very first sync of a large sheet can take a while. Later syncs only send the rows that changed.

## [1.0.0] - 2026-11-29

### Added
- First release: single-page **Tour Expense Sheet** web app (`index.html`) built on the look and feel of the Hotel Booking Status Report.
- Expense table with the columns **Date**, **Detail (Running)**, **Rate**, **Advance** and **Other**, plus header fields (Customer / Group, Guide, Car / Driver, Pax, Tour period, Cash advance received, Remark).
- Totals for Rate, Advance, Other and Total expenses, with an optional cash advance and balance line.
- Filters by column (All / Rate / Advance / Other), by text and by date range. Totals are shown for both *All* and *Filtered*, and only the filtered rows are printed. **Sort by date** button.
- Several sheets in a sidebar with search, copy and delete (with Undo), automatic saving in the browser, JSON backup / import, light and dark mode, and **Save as PDF**.
- Detail suggestion list with a manager (add, rename, delete, bulk-add).
- **Notion as the database** through a small server-side proxy so the Notion token never reaches the browser: Cloudflare Pages Function (`functions/api/[[path]].js`) and an equivalent Node/Express server (`server.js`), both using `notion-core.js`. Optional passcode, one-click creation of the two Notion databases (*Tour Expense Sheets* and *Tour Expense Lines*), offline-first use with automatic sync, and "(local copy)" protection when the same sheet was changed on two devices.
- Responsive layout: expense rows become cards on phones, with 16 px inputs to avoid iOS zoom.
