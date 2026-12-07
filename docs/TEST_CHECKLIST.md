# Test checklist

Work through this list once after setup and again after every bigger change. Tick each box as you go.

## Automatic tests (on the computer)
- [ ] `cd tests && npm install && npm test` shows **16 passing**.
  These tests run the real `Code.gs` and the real website against fake Google services.
- [ ] `cd app && npx tsc --noEmit` shows no errors.

## 1. Enquiry from the website reaches the owner
- [ ] Open the website on a phone that is not the owner's. Go to **Enquiry** and send: name, number, a two-line message, monthly update ticked.
- [ ] The page says "Thank you, {name}. We received your enquiry and will contact you soon." and shows the "Also send on WhatsApp / by email" buttons.
- [ ] Within a few seconds, the **owner phone gets a notification** "New enquiry from {name}" showing the first line of the message. Check it while the app is closed.
- [ ] **An email** arrives at tjindustries_1993@yahoo.com with every detail of the enquiry.
- [ ] Tap the notification. The app asks for the password, then opens **Enquiries** with that enquiry highlighted.
- [ ] The enquiry has an orange left border and a **New** tag. The Enquiries tab and the app icon show the unread count.
- [ ] In **Customers**, the person appears as "from enquiry form", "never reminded", with a **Due** tag. Send a second enquiry from the same number: there is still only **one** customer row.

## 2. Offline enquiry
- [ ] On a customer phone, turn on aeroplane mode and send an enquiry from the app.
- [ ] The app says it is saved, and shows the "Send on WhatsApp" and "Send by email" buttons, already filled in.
- [ ] Turn aeroplane mode off. Within a minute, the toast "Your saved enquiry has been sent." appears and the enquiry shows in the owner panel. It must not appear twice.

## 3. Owner panel
- [ ] Holding the logo for less than 3 seconds does nothing. Holding it for 3 seconds asks for the password.
- [ ] A wrong password shows "Wrong password. Try again." After 5 wrong tries, the panel is locked for 60 seconds.
- [ ] Press the Home button and come back. The owner panel is locked again.
- [ ] Reply on WhatsApp, Call and Email open the right apps. Email only shows when the enquiry has an email.
- [ ] Mark as read removes the New tag and lowers the badge count.
- [ ] Delete asks for confirmation in an in-app dialog.
- [ ] Paste `New enquiry from Meena (+91 90000 11111) meena@mail.com: Roof repair | Monthly updates: No` into the paste box. Every field fills in. Tap **Save to my lists**.

## 4. Send a reminder
- [ ] Edit the reminder message and save it. Close and reopen the panel: the new text is still there.
- [ ] Tap **Send reminder** on one customer. WhatsApp opens with "Hello {name}, …" filled in. Come back: the customer now says "last reminded today" and the Due tag is gone.
- [ ] Tap **Send Reminder to All**, then:
  - [ ] **SMS:** the messaging app opens with all due numbers and the message.
  - [ ] **Email:** the mail app opens with the customer emails in BCC.
  - [ ] **WhatsApp:** chats open one after another, using the **Next** button.
- [ ] The summary line updates ("0 of N customers are due…").
- [ ] **Download all numbers (CSV)** opens the share sheet. The file opens in Sheets or Excel with the columns name, phone, email, source and last_reminded.

## 5. Upload a project from the app, see it on the website
- [ ] **Add photos:** type a name, add 3 photos from the gallery, then 1 with **Take photo**. The button changes to "Add another file" and the text says "4 files added".
- [ ] Remove one photo with ×.
- [ ] Include a photo larger than 3 MB. It uploads without an error, because it is made smaller automatically.
- [ ] Tap **Upload**. The progress reads "Uploading photo 2 of 3…", then "Project added. It is now live in the project gallery."
- [ ] Turn on aeroplane mode and try again. A clear "No internet" message appears with a **Retry** button.
- [ ] The project appears in the app under **Home → Recent work** and under **Projects**.
- [ ] Reload the **website**. The project appears in Recent work and in the Project gallery, with the "3 photos" badge.
- [ ] Open the project photos. Previous / Next, swipe and pinch-zoom all work, and the counter shows "2 of 3".
- [ ] **Manage → Projects → Edit → Delete project** asks for the password again. A wrong password shows "Wrong password. Try again." After deleting, the photos are in Drive's bin.

## 6. Website extras and owner panel on a computer
- [ ] Open `https://YOUR-DOMAIN/#owner` (or click the logo 5 times). After the password, the same tabs as in the app appear.
- [ ] Each feature switch in **Manage → Extra features** hides or shows that section in both the app and the website: About, Reviews, Before/after, Quote, Map, Arabic, Profile PDF, FAQ and Privacy.
- [ ] **العربية** switches the layout to right-to-left, in the app and on the website.
- [ ] Light/dark follows the phone setting, and the theme button overrides it.
- [ ] Send `website/share/tj-industries.html` to a phone on WhatsApp, open it, and send an enquiry. It arrives like any other.
- [ ] Sharing the website link on WhatsApp shows the preview image (Open Graph).
