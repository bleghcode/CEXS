# Changelog

All notable changes to **Tour Expense Sheet** are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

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
