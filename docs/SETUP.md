# TJ Industries: setup guide

This guide takes you from nothing to a live website, a working app and notifications on your phone.
Do the steps in order. Each one says what you should see when it worked.

You need:
- a Google account (Gmail). Your data and photos are kept here, for free.
- a computer with this project downloaded, plus Node.js. Node.js is only needed for steps D and E.
- your phone.

---

## A. Create the Google Sheet and the photo folder

1. Go to <https://sheets.google.com> and create a **blank spreadsheet**. Name it **TJ Industries**.
2. In the sheet, open the menu **Extensions → Apps Script**. A code editor opens in a new tab.
3. Delete everything in the editor. Open the file `backend/Code.gs` from this project, copy all of it, and paste it into the editor.
4. Press the **Save** icon (the floppy disk).
5. Click the gear icon, **Project Settings**, and set **Time zone** to *(GMT+05:30) India Standard Time*.
6. Go back to the editor. In the toolbar, choose the function **setup** from the drop-down list, then press **Run**.
7. Google asks for permission. Click **Review permissions**, choose your account, then **Advanced → Go to TJ Industries (unsafe)** and **Allow**.
   This warning appears because you wrote the script yourself; it is safe.
   The script needs access to:
   - your Sheet, to save enquiries,
   - Drive, to store project photos,
   - Gmail, to email you new enquiries,
   - external requests, to send push notifications.

**What you should see:** your sheet now has the tabs **Enquiries, Customers, Projects, Services, Settings, Devices**.
Your Google Drive also has a new folder called **TJ Industries Projects**.
The exact columns of each tab are listed in `backend/SHEETS.md`.

> The owner password starts as **1066**. It is stored scrambled (hashed) in the Settings tab. Change it later in the owner panel.

## B. Publish the script as a web app and copy the URL

1. In the Apps Script editor, click **Deploy → New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Fill in:
   - Description: `TJ Industries backend`
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Press **Deploy**, then **Copy** the **Web app URL**. It looks like `https://script.google.com/macros/s/AKfy…/exec`.

**Check it works:** paste the URL into your browser with `?action=getSite` added at the end. You should see text that starts with `{"ok":true,`.

> **When you change Code.gs later:** use **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. This keeps the **same URL**. If you choose "New deployment" instead, the URL changes and you would have to update the app and the website.

Optional test: choose the function **testNotifications** and press **Run**. You should receive a test email.

## C. Put the URL in the website and the app

- **Website:** open `website/config.js` and paste the URL between the quotes:
  `BACKEND_URL: "https://script.google.com/macros/s/AKfy…/exec",`
- **App:** open `app/src/config.ts` and paste the same URL:
  `export const DEFAULT_BACKEND_URL = 'https://script.google.com/macros/s/AKfy…/exec';`

(You can also change the app's URL later without rebuilding: **Owner panel → Settings → Backend URL**.)

## D. Build the app (Android and iPhone) with EAS

Do this on the computer, in a terminal, inside the `app` folder.

1. Install the tools once: `npm install`, then `npm install -g eas-cli`.
2. Create a free Expo account at <https://expo.dev/signup>, then run `eas login`.
3. Run `eas init`. It links the app to your Expo account. Push notifications need this step.
4. **Android notifications (one time).** Android notifications go through Google Firebase:
   1. Go to <https://console.firebase.google.com> and click **Add project**. Name it "TJ Industries".
   2. Click **Add app → Android**. Package name: `com.tjindustries.app`. Download **google-services.json** and put it in the `app` folder.
   3. Open `app/app.json`. Inside `"android": { … }`, add the line: `"googleServicesFile": "./google-services.json",`
   4. In Firebase, go to **Project settings → Service accounts → Generate new private key**. Keep that file safe; it is a password. Do **not** add it to the project folder or to GitHub.
   5. Run `eas credentials`, choose **Android → production → Google Service Account → Manage your Google Service Account Key for Push Notifications (FCM V1)** and upload that key.
5. **Test build for your own Android phone (APK):** `eas build -p android --profile preview`.
   When it finishes, open the link on your phone and install the APK.
6. **Google Play build (AAB):** `eas build -p android --profile production`.
7. **iPhone build:** `eas build -p ios --profile production`. Sign in with your Apple Developer account when asked. EAS creates the iPhone push certificate for you.

### Publish to the stores
- **Google Play:** create a developer account at <https://play.google.com/console>. It costs **US$25 once**.
  Create an app named "TJ Industries", fill in the store listing (text is in `docs/STORE_LISTING.md`), and upload the `.aab` file.
  Alternatively, run `eas submit -p android` to upload it for you.
- **App Store:** join the Apple Developer Program at <https://developer.apple.com/programs/>. It costs **US$99 per year**.
  Create the app in App Store Connect (bundle ID `com.tjindustries.app`), then run `eas submit -p ios`.
- **Privacy policy link** for both stores: `https://YOUR-DOMAIN/privacy.html`.

After the stores approve the app, paste the store links in **Owner panel → Manage → Extra features → Links**.
The website will then show the "Download our app" buttons.

## E. Put the website online (free) and connect your domain

### Option 1: GitHub Pages (this project is already set up for it)
1. On GitHub, open the repository, go to **Settings → Pages**, and under "Build and deployment" set **Source: GitHub Actions**.
2. Upload your changes to GitHub (after step C). The website is published automatically in about a minute.
   You will see its address in Settings → Pages, for example `https://ty-rigdriller.github.io/TJ-Industries/`.
3. **Custom domain** (for example `tjindustries.in`): buy it from a registrar such as GoDaddy, Hostinger or Namecheap. Then:
   - In Settings → Pages → **Custom domain**, type `tjindustries.in` and press Save. Tick **Enforce HTTPS** once it becomes available.
   - At your registrar, add these DNS records:
     - Four **A** records for `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
     - One **CNAME** record for `www`, pointing to `ty-rigdriller.github.io`
   - DNS can take up to 24 hours to start working.

### Option 2: Netlify
1. Sign in at <https://app.netlify.com>. Choose **Add new site → Import an existing project → GitHub** and pick this repository.
2. Set **Base directory** to `website`. The other settings are read from `website/netlify.toml`.
3. To use your own domain, go to **Domain management → Add a domain** and follow Netlify's DNS instructions.

**If your domain is not `tjindustries.in`:** replace `tjindustries.in` with your domain in these files:
- `website/index.html` (canonical and og: lines)
- `website/sitemap.xml`
- `website/robots.txt`
- `website/privacy.html`
- `website/config.js` (SITE_URL)

### Sending the website as a file on WhatsApp
Run `node tools/build-single.mjs`. It creates **`website/share/tj-industries.html`**, the whole website in one file.
Send that file on WhatsApp. When a customer opens it on their phone, their enquiries still reach your sheet, your email and your phone.

## F. Turn on notifications on your phone

1. Install the app on your phone (from step D).
2. Hold the **TJ** logo at the top for **3 seconds**. Type the password (**1066**, or your new one) and tap **Open**.
3. The app asks **"Get enquiry notifications?"**. Tap **Allow**, then allow notifications when the phone asks.
4. Check the **Devices** tab in your Google Sheet. It now has a row for your phone.

From now on, every enquiry from the website or the app:
- shows up as a notification on your phone, even when the app is closed,
- is emailed to `tjindustries_1993@yahoo.com`,
- appears in **Owner panel → Enquiries**.

Repeat step F on any other phone that should get notifications.

---

## Everyday use

| You want to… | Do this |
|---|---|
| Open the owner panel (app) | Hold the TJ logo for 3 seconds, then enter the password |
| Open the owner panel (website, on a computer) | Add `#owner` to the end of the website address, or click the TJ logo 5 times quickly |
| Add an enquiry that came on WhatsApp | Enquiries → "Add an enquiry received on WhatsApp or email" → paste → Save to my lists |
| Send the monthly reminder | Customers → **Send Reminder to All** → choose SMS, Email or WhatsApp |
| Add finished work to the gallery | Add photos → name → Add file / Take photo → Upload |
| Change services, tagline, FAQ, reviews | Manage |
| Switch a feature on or off | Manage → Extra features |
| Change the password | Settings → Change the owner password |

**Security notes**
- The owner panel locks itself when the app goes to the background.
- After 5 wrong passwords, the panel is locked for 60 seconds.
- Use a longer password than 1066 once everything works.
