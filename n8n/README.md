# n8n Automation Blueprint — Unnayan Homes

All outbound webhooks sent from Next.js carry these security headers:

- `X-Unnayan-Event`: event name (`booking.confirmed`, `booking.checked_out`, `payment.verified`, `webhook.test`)
- `X-Unnayan-Signature`: `sha256=<HMAC_SHA256(raw_body, N8N_WEBHOOK_SECRET)>`
- `X-Unnayan-Property`: property slug (`unnayan-homes`)

---

## Flow 1: WhatsApp Booking Inquiry
1. Trigger: WhatsApp Business Cloud API / Evolution API / Gupshup Webhook node.
2. Filter: Message matches booking keywords (`book`, `room`, `stay`, `price`, `available`, `date`).
3. Action: Reply via WhatsApp with the Unnayan Homes booking link:
   `https://<custom_domain>/rooms?ref=whatsapp`

---

## Flow 2: Booking Confirmed Notification
- **Trigger**: Webhook node (`POST /webhook/unnayan-booking-confirmed`)
- **Payload**:
```json
{
  "event": "booking.confirmed",
  "property": {
    "id": "11111111-1111-4111-8111-111111111111",
    "name": "Unnayan Homes",
    "slug": "unnayan-homes",
    "map_pin_url": "https://maps.google.com/?q=Unnayan+Homes"
  },
  "booking": {
    "id": "...",
    "booking_code": "UH-2026-0412",
    "source": "whatsapp_online",
    "room_name": "Shelter Suite",
    "check_in": "2026-12-24",
    "check_out": "2026-12-26",
    "nights": 2,
    "total_amount": 15232,
    "payment_method": "razorpay",
    "payment_status": "paid",
    "guest_name": "Aarav Sen",
    "guest_phone": "+919864012345"
  },
  "timestamp": "2026-12-21T06:30:00.000Z"
}
```
- **Action**: Send WhatsApp template confirmation with booking code, room, dates, receipt total, check-in time (`13:00`), and Google Maps pin.

---

## Flow 3: 6-Hour Post-Checkout Google Review Ping
- **Trigger**: Webhook node (`POST /webhook/unnayan-post-checkout-review`)
- **Recommended Workflow**:
  1. Verify `X-Unnayan-Signature` header.
  2. `Wait` node: **6 hours**.
  3. Send WhatsApp message asking for a 1–5 star rating with `property.google_review_url`.
  4. `HTTP Request` node back to Next.js:
     - `POST https://<custom_domain>/api/webhooks/n8n/review-callback`
     - Header: `Authorization: Bearer <N8N_CALLBACK_TOKEN>`
     - Body: `{ "booking_id": "{{ $json.booking.id }}", "sent_at": "{{ $now.toISO() }}" }`
- **Backup Cron Safety Net**: Hourly schedule querying `bookings` where `status = 'checked_out'`, `checked_out_at <= now() - interval '6 hours'`, and `review_sent_at IS NULL`.
