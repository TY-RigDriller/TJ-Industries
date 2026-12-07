# Google Sheet layout

You do **not** need to type these headers yourself. Running `setup` in the Apps Script editor
creates every sheet below with these exact columns (row 1), the Drive folder
**TJ Industries Projects**, and the default settings. This page is for reference.

Columns marked *text* are formatted as plain text so Google Sheets does not turn
phone numbers into numbers.

## Enquiries

| Col | Header      | Example                         | Notes |
|-----|-------------|---------------------------------|-------|
| A   | id          | `a91c03f2d4e1`                  | *text*, unique id |
| B   | createdAt   | 07/12/2026 21:43:00             | date/time received |
| C   | name        | Ravi Kumar                      | |
| D   | phone       | `919443423792`                  | *text*, digits with country code, no `+` |
| E   | email       | ravi@example.com                | may be empty |
| F   | message     | Need a steel gate, 12 ft wide   | |
| G   | optin       | TRUE                            | ticked "monthly update" |
| H   | read        | FALSE                           | owner marked as read |
| I   | source      | website / manual                | `website` = from app or website form, `manual` = pasted by owner |
| J   | type        | enquiry / quote                 | quote = "Request a quote" form |

## Customers

| Col | Header       | Example              | Notes |
|-----|--------------|----------------------|-------|
| A   | phone        | `919443423792`       | *text*, unique — no duplicates |
| B   | name         | Ravi Kumar           | |
| C   | email        | ravi@example.com     | may be empty |
| D   | source       | enquiry / manual     | shown as "from enquiry form" / "added by you" |
| E   | createdAt    | 07/12/2026 21:43:00  | |
| F   | lastReminded | 01/12/2026 10:00:00  | empty = never reminded |

## Projects

| Col | Header      | Example                                   | Notes |
|-----|-------------|-------------------------------------------|-------|
| A   | id          | `5f0e2c9a1b77`                            | *text* |
| B   | title       | Warehouse roof, Coimbatore                | |
| C   | description | 12,000 sq ft roofing in 3 weeks           | may be empty |
| D   | photoIds    | `1AbC…,1DeF…,1GhI…`                       | *text*, Google Drive file ids in display order |
| E   | beforeAfter | FALSE                                     | TRUE = photo 1 is "before", photo 2 is "after" |
| F   | createdAt   | 07/12/2026 21:43:00                       | |
| G   | updatedAt   | 07/12/2026 21:43:00                       | |

## Services

| Col | Header      | Example                     |
|-----|-------------|-----------------------------|
| A   | order       | 1                           |
| B   | title       | Fabrication and welding     |
| C   | description | Steel structures, frames…   |

## Settings

Two columns: **key** (A) and **value** (B), both *text*.

| key              | What it is |
|------------------|------------|
| pinHash, pinSalt | The owner password, stored hashed. Never edit by hand. To reset to `1066`, delete both rows. |
| tagline, sub     | Home page headline and sub-line |
| phone, whatsapp, email | Contact details shown to customers (`whatsapp` = digits only, e.g. `919443423792`) |
| ownerEmail       | Where new-enquiry emails go (default `tjindustries_1993@yahoo.com`) |
| address, mapsQuery | Footer address; what Google Maps searches for directions |
| about            | About Us text |
| reminderTemplate | Monthly reminder message, `{name}` = customer name |
| features         | JSON on/off switches: `about, reviews, beforeAfter, quote, map, arabic, profilePdf, faq, privacy` |
| faq              | JSON list `[{"q":"…","a":"…"}]` |
| reviews          | JSON list `[{"name":"…","text":"…","rating":5}]` |
| playUrl, appStoreUrl, apkUrl | "Download our app" links (empty = button hidden) |
| profilePdfUrl    | Company profile PDF link (e.g. a public Google Drive link) |

All of these can be changed from the owner panel (app or website), so you rarely need to open this sheet.

## Devices

| Col | Header     | Example                                  | Notes |
|-----|------------|------------------------------------------|-------|
| A   | token      | `ExponentPushToken[xxxxxxxxxxxxxx]`      | *text*, the owner phone's push address |
| B   | platform   | android / ios                            | |
| C   | deviceName | Pixel 8                                  | |
| D   | enabled    | TRUE                                     | FALSE = notifications switched off, or phone no longer registered |
| E   | createdAt  | 07/12/2026 21:43:00                      | |
| F   | lastSeen   | 07/12/2026 21:43:00                      | |
