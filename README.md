# TJ Industries

*Reliable work, delivered on time.*

This repository holds the TJ Industries **mobile app** (Android and iOS), the **companion website** and their **shared backend**.
An enquiry sent from the website shows up in the app's owner panel. Projects uploaded from the app show up on the website.

| Folder | What it is |
|---|---|
| [`app/`](app/) | Expo (SDK 58) + React Native + TypeScript app: customer screens, plus a hidden owner panel |
| [`website/`](website/) | Mobile-first single-page website (HTML, CSS, vanilla JS) with the same hidden owner panel |
| [`backend/`](backend/) | Google Apps Script (`Code.gs`) running on Google Sheets and Google Drive. [`SHEETS.md`](backend/SHEETS.md) lists every column |
| [`docs/`](docs/) | [Setup guide](docs/SETUP.md), [store listing text](docs/STORE_LISTING.md), [test checklist](docs/TEST_CHECKLIST.md) |
| [`tests/`](tests/) | Automated tests: the real `Code.gs` and the real website, run against fake Google services |
| [`tools/`](tools/) | `make-assets.mjs` (icons, splash, OG image) and `build-single.mjs` (website as one shareable HTML file) |

**Start here: [docs/SETUP.md](docs/SETUP.md).**

## How it fits together

```
 Website (GitHub Pages / Netlify)  ─┐
 Single HTML file sent on WhatsApp ─┼──►  Apps Script web app  ──►  Google Sheet (Enquiries, Customers, Projects, Services, Settings, Devices)
 Mobile app (customer + owner)     ─┘          │                   Google Drive "TJ Industries Projects" (photos)
                                                ├──►  Expo Push API  ──►  owner's phone notification
                                                └──►  Gmail          ──►  tjindustries_1993@yahoo.com
```

- **Public actions:** `getSite`, `getProjects`, `getServices`, `submitEnquiry`.
- **Owner actions** (POST only): the owner password is checked **on the server** against a salted hash in the Settings sheet. After 5 wrong tries, logins are locked for 60 seconds, and the lock doubles each time it happens again.

## Developer quick start

```bash
# app
cd app && npm install && npx expo start      # needs a development build for notifications
npx tsc --noEmit

# tests (backend + website end-to-end)
cd tests && npm install && npm test

# website
node tools/build-single.mjs                  # makes website/share/tj-industries.html
npx serve website                            # or open website/index.html directly
```

Notes:
- **App navigation** uses a small custom tab shell instead of Expo Router. This keeps the hidden owner panel completely separate from customer routes.
- **Pinch-zoom** in the photo viewer and the before/after slider are built on React Native's own `PanResponder`. That avoids extra native gesture libraries.
- **Language:** customer-facing text is in English and Arabic. The owner panel is in English.
