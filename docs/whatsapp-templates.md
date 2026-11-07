# WhatsApp setup (platform number)

The app sends three **approved message templates** from one shared WhatsApp Business number. Create them in
WhatsApp Manager → Message templates, in English (`en`), Sinhala and Tamil, with exactly these components (the app
fills the parameters by position). Then enter the names and language codes under **Settings → Platform settings**.

Meta's language codes: check that Sinhala is offered for your account; if not, use English for Sinhala-speaking
guests by entering `en` as the Sinhala code. Template wording below is a starting point — have a native speaker
review the Sinhala and Tamil before submitting.

## 1. `event_invitation` (category: Marketing or Utility)

| Component | Content |
|---|---|
| Header | **Image** (the invitation card; sample: any JPG) |
| Body | 3 parameters: `{{1}}` household name, `{{2}}` event title, `{{3}}` date |
| Button 0 | Quick reply: **Attending** |
| Button 1 | Quick reply: **Not attending** |
| Button 2 | Visit website, dynamic URL: `<APP_URL>/i/{{1}}` (text: **Open invitation**) |

- en: `Dear {{1}}, you're warmly invited to {{2}} on {{3}}. Tap a button to reply, or open your invitation for details.`
- si: `ආදරණීය {{1}}, {{3}} දින පැවැත්වෙන {{2}} සඳහා ඔබට සාදරයෙන් ආරාධනා කරමු. පිළිතුරු දීමට බොත්තමක් තට්ටු කරන්න, නැතහොත් විස්තර සඳහා ඔබේ ආරාධනය විවෘත කරන්න.`
- ta: `அன்புள்ள {{1}}, {{3}} அன்று நடைபெறும் {{2}} நிகழ்வுக்கு உங்களை அன்புடன் அழைக்கிறோம். பதிலளிக்க ஒரு பொத்தானைத் தட்டவும், அல்லது விவரங்களுக்கு உங்கள் அழைப்பைத் திறக்கவும்.`
- Buttons si: `පැමිණෙනවා` / `පැමිණිය නොහැක` / `ආරාධනය විවෘත කරන්න`; ta: `வருகிறேன்` / `வர இயலாது` / `அழைப்பைத் திற`

## 2. `rsvp_reminder` (category: Utility)

| Component | Content |
|---|---|
| Body | `{{1}}` household name, `{{2}}` event title, `{{3}}` reply-by date |
| Buttons 0–2 | Same as the invitation (two quick replies, then the dynamic URL button) |

- en: `Hi {{1}}, a gentle reminder to reply to the invitation for {{2}} by {{3}}.`
- si: `ආයුබෝවන් {{1}}, කරුණාකර {{3}} ට පෙර {{2}} ආරාධනයට පිළිතුරු දෙන්න.`
- ta: `வணக்கம் {{1}}, {{3}} க்குள் {{2}} அழைப்புக்குப் பதிலளிக்குமாறு அன்புடன் நினைவூட்டுகிறோம்.`

## 3. `event_day_before` (category: Utility)

| Component | Content |
|---|---|
| Body | `{{1}}` household name, `{{2}}` function name, `{{3}}` date and time, `{{4}}` venue |
| Button 0 | Visit website, dynamic URL: `<APP_URL>/i/{{1}}` (text: **Directions**) — the app sends `<token>/map/<functionId>` |

- en: `Hi {{1}}, we look forward to seeing you tomorrow at {{2}}, {{3}}, {{4}}.`
- si: `ආයුබෝවන් {{1}}, හෙට {{3}} {{4}} හි පැවැත්වෙන {{2}} හිදී ඔබව හමුවීමට බලාපොරොත්තු වෙමු.`
- ta: `வணக்கம் {{1}}, நாளை {{3}} {{4}} இல் நடைபெறும் {{2}} நிகழ்வில் உங்களைச் சந்திக்க ஆவலுடன் உள்ளோம்.`

## Webhook

App dashboard → WhatsApp → Configuration: callback URL `<APP_URL>/api/whatsapp/webhook`, verify token from the
platform settings (generated on first save), subscribe to the **messages** field. Payloads are verified with the
app secret (`X-Hub-Signature-256`) and processed by the job runner.

## What happens to replies

- **Attending / Not attending** on an event with one function: every member of the household is recorded with that
  answer, and the guest gets a thank-you with their link. With several functions the guest gets their link to choose
  per function and person.
- **STOP** (also `නවත්වන්න`, `நிறுத்து`): that phone number gets no more WhatsApp/SMS messages from any event;
  **START** turns them back on.
