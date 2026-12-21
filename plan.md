# Unnayan Homes — Homestay POS & Automated Booking System

## 1. Architecture Strategy: "Build for One, Architect for Many"

Right now, we are launching specifically for **Unnayan Homes** (connected to their own custom domain). However, instead of building a pure single-tenant setup that becomes expensive and painful to maintain as you add more homestays, we use a **lightweight multi-tenant foundation**:

* **Today (Launch):** Hardcode **Unnayan Homes** as Property #1. Focus 100% of the UI, POS, and n8n automation flows on getting them live fast—no SaaS billing portal or self-serve onboarding clutter yet.
* **Tomorrow (Scale to 10–50+ Homestays):** Every core table already carries a `property_id` and is protected by Supabase Row-Level Security (RLS). When Homestay #2 signs up, you simply add one row to `properties`, connect their custom domain in Vercel to the **same app**, and your hosting cost stays flat on a single Supabase Pro instance.

### Core Business Rules (Unnayan Homes)
* **Offline / Walk-in Rule:** No 20% deposit. Guests scan the front-desk QR code, fill out their details + IDs, and pay directly in **full via UPI or Cash**.
* **Online / WhatsApp Rule:** Guests inquiring via WhatsApp receive an automated booking form link via **n8n**, pick an available room/date, and pay online via **Razorpay** (or PhonePe).
* **Post-Checkout Automation:** **6 hours after checkout**, an automated WhatsApp message asks the guest for their experience and a **1–5 star Google Review**.

---

## 2. Tech Stack

* **Frontend / Backend:** Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui
* **Database, Auth & Storage:** Supabase (PostgreSQL + RLS + Private Storage for ID documents)
* **Payments:** Razorpay / PhonePe (Online) + Manual UPI / Cash reconciliation (Offline POS)
* **Automations:** n8n (connected via webhooks for WhatsApp messaging & 6-hour review follow-ups)
* **Hosting:** Vercel (with custom domain routing per property)

---

## 3. Core Pages (5-Page Scope)

### 3.1 Rooms & Availability (`/rooms`)
* Photo gallery of all rooms at Unnayan Homes with amenities, capacity, and nightly rate.
* Live date-picker checking availability directly against the shared `bookings` table.
* Direct **"Book Now"** action that routes to the booking form pre-filled with the selected room and dates.

### 3.2 Main Booking & Check-In Form (`/book` & `/checkin`)
* Shared mobile-first form used by both:
  * **Online guests** (coming from WhatsApp / `/rooms`).
  * **Offline walk-in guests** (scanning the front-desk QR code).
* Collects: Primary guest details (name, phone, email, address), check-in/check-out dates, selected room, co-guest details, and **ID document uploads** (Aadhaar/Passport/Driving License saved to a private Supabase bucket scoped by `property_id`).

### 3.3 POS Dashboard (`/pos`)
* Designed for the front-desk tablet or desktop screen.
* Displays the **scannable QR code** pointing to `/checkin` for walk-in guests.
* Includes a **Caretaker Assisted Entry** mode so the caretaker can fill out and submit the guest form on the guest's behalf if there is a phone issue.
* Direct **Full Payment (UPI / Cash)** status toggle with zero deposit logic.

### 3.4 Admin Dashboard (`/admin`)
Unified live calendar and guest registry fed by both online and offline bookings.

* **Owner Role (Full Access):**
  * View all guest records and private ID documents.
  * View full monthly revenue, payment logs, and analytics.
  * Add/edit rooms, pricing, and photos.
  * Manage caretaker accounts and role permissions.
  * Trigger or inspect n8n webhook/notification logs.
* **Caretaker Role (Limited Access):**
  * View today's check-ins, check-outs, and active room status.
  * Use the POS Assisted Entry form and mark walk-in payments as **Cash** or **UPI Received**.
  * No access to monthly financial summaries, revenue reports, pricing edits, or destructive settings.

### 3.5 Payment Dashboard (`/payments`)
* **Online Payments:** Razorpay/PhonePe checkout session verification, transaction IDs, and payment status webhooks.
* **Offline Payments:** Logged UPI/Cash payments from the POS front desk.
* Monthly reconciliation view (Owner-only) combining online and offline settlements.

---

## 4. Database Schema & Zero Double-Booking Strategy

Every table below includes `property_id` (referencing `properties.id`) so multiple homestays can safely share one database with zero data leakage.

### Core Tables (Supabase PostgreSQL)
1. **`properties`** — `id`, `name` (`"Unnayan Homes"`), `slug`, `custom_domain`, `logo_url`, `primary_color`, `whatsapp_webhook_url`, `google_review_url`, `is_active`, `created_at`
2. **`profiles`** — `id` (auth user), `property_id`, `full_name`, `role` (`owner` | `caretaker`), `phone`, `created_at`
3. **`rooms`** — `id`, `property_id`, `name`, `slug`, `description`, `price_per_night`, `max_guests`, `amenities`, `photos` (JSONB), `is_active`
4. **`bookings`** — `id`, `property_id`, `room_id`, `source` (`pos_qr` | `pos_caretaker` | `whatsapp_online` | `direct_web`), `status` (`pending` | `confirmed` | `checked_in` | `checked_out` | `cancelled`), `check_in`, `check_out`, `total_amount`, `payment_status` (`unpaid` | `paid`), `payment_method` (`upi` | `cash` | `razorpay`), `primary_guest_name`, `primary_guest_phone`, `notes`, `checked_out_at`, `review_sent_at`, `created_at`
5. **`booking_guests`** — `id`, `property_id`, `booking_id`, `full_name`, `age`, `id_type`, `id_document_path` (private storage path)
6. **`payments`** — `id`, `property_id`, `booking_id`, `amount`, `method` (`upi` | `cash` | `razorpay`), `gateway_order_id`, `gateway_payment_id`, `status`, `recorded_by`, `created_at`
7. **`webhook_logs`** — `id`, `property_id`, `event_type`, `payload` (JSONB), `status`, `response_code`, `created_at`

### Preventing Double Bookings
* **PostgreSQL Exclusion Constraint:** Using the `btree_gist` extension, enforce a database-level rule on `bookings` so two active bookings (`pending`, `confirmed`, `checked_in`) for the same `room_id` can **never** have overlapping `[check_in, check_out)` date ranges.
* Both the WhatsApp online form and the front-desk POS check the exact same table atomically before confirming a booking.

### Data Isolation (Multi-Tenant Ready)
* **Supabase RLS Policies:** Every query from authenticated users (`owner` / `caretaker`) is scoped to `property_id = auth_user_property_id()`.
* **Host-Based Resolution:** Next.js middleware resolves the incoming domain (`unnayanhomes.com` → `properties.custom_domain`) or falls back to the default `Unnayan Homes` property ID during local development.

---

## 5. n8n Automation & Webhook Architecture

Webhooks read `whatsapp_webhook_url` and `google_review_url` from the `properties` table, making it easy to plug in different n8n workflows or Google Review links per homestay later.

### Flow 1: WhatsApp Booking Inquiry
1. Guest sends a booking message on WhatsApp to Unnayan Homes.
2. **n8n** detects the booking intent and immediately replies with the **Unnayan Homes booking link** (`https://domain.com/rooms` or `/book`).

### Flow 2: Booking Confirmation Webhook
1. When a booking is confirmed (either after online Razorpay webhook success or after POS full UPI/Cash collection), Next.js sends a signed `POST` request to the property's **n8n Booking Confirmed webhook**.
2. **n8n** sends a formatted WhatsApp confirmation containing:
   * Guest name, room name, check-in/out dates
   * Payment receipt summary
   * Location pin / check-in instructions

### Flow 3: 6-Hour Post-Checkout Google Review
1. When the Owner or Caretaker marks a booking as **Checked Out**, `checked_out_at` is timestamped in Supabase.
2. Next.js triggers an **n8n webhook** (which uses a **Wait 6 hours** node) — *or* an hourly n8n cron job queries `bookings` where `checked_out_at <= NOW() - 6 hours` and `review_sent_at IS NULL`.
3. **n8n** sends a WhatsApp message asking the guest about their stay and sharing the property's **1–5 star Google Review link**.
4. Marks `review_sent_at` in Supabase so the guest is never messaged twice.

---

## 6. Build Phases

* **Phase 1: Database & Auth Setup**
  * Run Supabase SQL schema (`properties`, `property_id` columns, `btree_gist` overlap constraint, private ID storage bucket, and RLS policies for Owner vs. Caretaker).
  * Seed **Unnayan Homes** as Property #1 and add its rooms.
* **Phase 2: Core Guest Pages**
  * Build `/rooms` (gallery + live availability).
  * Build `/book` and `/checkin` (shared form + ID uploads).
* **Phase 3: POS & Admin Dashboards**
  * Build `/pos` (QR display + Caretaker Assisted Entry + UPI/Cash direct settlement).
  * Build `/admin` (role-gated Owner vs. Caretaker views + unified calendar).
* **Phase 4: Payments & Webhooks**
  * Build `/payments` dashboard + integrate Razorpay/PhonePe order & webhook verification.
  * Wire up outbound webhook calls to n8n (Booking Confirmation & 6-Hour Review trigger).
* **Phase 5: Domain & Go-Live**
  * Connect Unnayan Homes custom domain on Vercel.
  * Test full end-to-end flows: WhatsApp link → booking → overlap check → checkout → 6-hour review ping.