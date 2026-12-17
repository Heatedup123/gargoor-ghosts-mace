# WhatsApp bot: wiring notes

The in-app screen at `/whatsapp` simulates the conversation. To go live, connect the
WhatsApp Business Cloud API to a webhook and reuse the same flow.

## Flow
1. User sends a photo → reply "Got it! Checking the photo…", run the selected AI photo check, then ask for (or read) the shared location.
2. Create the report → reply with the report ID and "Bring the trap to the dock to verify & earn points. Dock hours: 6am–6pm."
3. Dock officer records the weight → send "Verified! {kg}kg. +{points} points added. You're #{rank} on the monthly leaderboard."

## Commands
`MENU`, `POINTS`, `PRIZE`, `REPORT`, `HELP` — see `commandReply()` in `src/routes/whatsapp.tsx` for instant answers. Other text messages use the same Ghost Guide AI and selected provider as the app; the demo strips app-only action buttons from those replies.

## Webhook outline (Node.js)
- `GET /webhook`: answer Meta's verification challenge (`hub.verify_token`).
- `POST /webhook`: verify the `X-Hub-Signature-256` header with the app secret before reading the body,
  then route `messages[0].type`: `image` → download media, create report; `text` → `botReply()`;
  `location` → attach GPS to the open report.
- Outbound: `POST https://graph.facebook.com/v{n}/{phone-number-id}/messages` with a bearer token kept in server secrets.
- Notifications sent from the app (`notifyWhatsApp()` in `src/lib/store.ts`) map to template messages:
  new report, points earned, prize won, challenge completed.
