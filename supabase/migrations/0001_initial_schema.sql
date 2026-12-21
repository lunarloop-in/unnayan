-- ============================================================================
-- Unnayan Homes — Multi-Tenant Homestay POS & Automated Booking Schema
-- Architecture: "Build for One, Architect for Many"
-- Hardened improvements over initial draft:
--   1. SECURITY DEFINER auth helper functions with locked search_path
--   2. Zero double-booking via btree_gist EXCLUDE constraint on active ranges
--   3. Online checkout hold expiration (hold_expires_at) to prevent stuck rooms
--   4. Public availability RPC returning ONLY date spans (zero guest PII leak)
--   5. Prevent caretaker role escalation / cross-tenant tampering in RLS
--   6. Private guest-ids storage bucket scoped by property_id
--   7. Updated_at triggers, human-friendly booking_code, GST/subtotal columns
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ----------------------------------------------------------------------------
-- 1. Utility: updated_at trigger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Core Table: properties (multi-tenant root)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  custom_domain text UNIQUE,
  tagline text,
  address text,
  city text,
  state text,
  phone text,
  email text,
  upi_id text,
  logo_url text,
  primary_color text NOT NULL DEFAULT '#0D0D0D',
  accent_color text NOT NULL DEFAULT '#B59449',
  check_in_time text NOT NULL DEFAULT '13:00',
  check_out_time text NOT NULL DEFAULT '11:00',
  gst_rate numeric(5, 2) NOT NULL DEFAULT 12.00,
  online_deposit_percent numeric(5, 2) NOT NULL DEFAULT 20.00,
  whole_villa_price numeric(10, 2) NOT NULL DEFAULT 26500.00,
  owner_email text NOT NULL DEFAULT 'lunarloop.in@gmail.com',
  caretaker_pin_hash text,
  whatsapp_number text,
  whatsapp_webhook_url text,
  review_webhook_url text,
  google_review_url text,
  map_pin_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_properties_updated_at ON public.properties;
CREATE TRIGGER trg_properties_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Core Table: profiles (linked to auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text,
  role text NOT NULL CHECK (role IN ('owner', 'caretaker')),
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_property ON public.profiles(property_id);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- SECURITY DEFINER helpers to avoid RLS recursion on profiles
CREATE OR REPLACE FUNCTION public.auth_user_property_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.property_id
  FROM public.profiles p
  WHERE p.id = auth.uid() AND p.is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.auth_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid() AND p.is_active = true
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- 4. Core Table: rooms
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  room_number text,
  category text NOT NULL DEFAULT 'Suite',
  description text NOT NULL DEFAULT '',
  short_description text NOT NULL DEFAULT '',
  price_per_night numeric(10, 2) NOT NULL CHECK (price_per_night >= 0),
  max_guests integer NOT NULL DEFAULT 2 CHECK (max_guests BETWEEN 1 AND 12),
  size_sqft integer,
  bed_config text,
  amenities text[] NOT NULL DEFAULT '{}',
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_featured boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (property_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_rooms_property_active ON public.rooms(property_id, is_active);

DROP TRIGGER IF EXISTS trg_rooms_updated_at ON public.rooms;
CREATE TRIGGER trg_rooms_updated_at
  BEFORE UPDATE ON public.rooms
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Core Table: bookings (with zero double-booking exclusion constraint)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code text NOT NULL UNIQUE,
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  room_ids uuid[] NOT NULL DEFAULT '{}',
  is_whole_villa boolean NOT NULL DEFAULT false,
  source text NOT NULL CHECK (source IN ('pos_qr', 'pos_caretaker', 'whatsapp_online', 'direct_web')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled')),
  check_in date NOT NULL,
  check_out date NOT NULL,
  nights integer GENERATED ALWAYS AS (check_out - check_in) STORED,
  adults_count integer NOT NULL DEFAULT 1 CHECK (adults_count >= 1),
  children_count integer NOT NULL DEFAULT 0 CHECK (children_count >= 0),
  subtotal_amount numeric(10, 2) NOT NULL DEFAULT 0 CHECK (subtotal_amount >= 0),
  gst_amount numeric(10, 2) NOT NULL DEFAULT 0 CHECK (gst_amount >= 0),
  discount_amount numeric(10, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total_amount numeric(10, 2) NOT NULL CHECK (total_amount >= 0),
  deposit_amount numeric(10, 2) NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0),
  paid_amount numeric(10, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  balance_due numeric(10, 2) NOT NULL DEFAULT 0 CHECK (balance_due >= 0),
  payment_status text NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'deposit_paid', 'pending', 'paid', 'refunded', 'failed')),
  payment_method text CHECK (payment_method IN ('upi', 'cash', 'razorpay', 'phonepe')),
  primary_guest_name text NOT NULL,
  primary_guest_phone text NOT NULL,
  primary_guest_email text,
  primary_guest_address text,
  notes text,
  hold_expires_at timestamptz,
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  review_sent_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_booking_dates CHECK (check_out > check_in)
);

-- Atomic Zero Double-Booking Exclusion Constraint
-- Blocks overlapping [check_in, check_out) ranges on the same room for active bookings
ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS no_overlapping_active_bookings;

ALTER TABLE public.bookings
  ADD CONSTRAINT no_overlapping_active_bookings
  EXCLUDE USING gist (
    room_id WITH =,
    daterange(check_in, check_out, '[)') WITH &&
  )
  WHERE (status IN ('pending', 'confirmed', 'checked_in'));

CREATE INDEX IF NOT EXISTS idx_bookings_property_dates
  ON public.bookings(property_id, check_in, check_out);
CREATE INDEX IF NOT EXISTS idx_bookings_status
  ON public.bookings(property_id, status);
CREATE INDEX IF NOT EXISTS idx_bookings_review_queue
  ON public.bookings(property_id, checked_out_at)
  WHERE status = 'checked_out' AND review_sent_at IS NULL;

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON public.bookings;
CREATE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Helper: Expire abandoned online pending holds before availability check/insert
CREATE OR REPLACE FUNCTION public.expire_stale_booking_holds(p_property_id uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE public.bookings
  SET
    status = 'cancelled',
    payment_status = CASE WHEN payment_status = 'pending' THEN 'failed' ELSE payment_status END,
    cancelled_at = now(),
    cancellation_reason = 'Online checkout hold expired'
  WHERE status = 'pending'
    AND payment_status <> 'paid'
    AND hold_expires_at IS NOT NULL
    AND hold_expires_at < now()
    AND (p_property_id IS NULL OR property_id = p_property_id);

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Core Table: booking_guests (primary + co-guests + private ID doc path)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booking_guests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  age integer CHECK (age IS NULL OR (age >= 0 AND age <= 120)),
  is_primary boolean NOT NULL DEFAULT false,
  id_type text CHECK (id_type IN ('aadhaar', 'passport', 'driving_license', 'voter_id')),
  id_last4 text,
  id_document_path text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_booking_guests_booking ON public.booking_guests(booking_id);
CREATE INDEX IF NOT EXISTS idx_booking_guests_property ON public.booking_guests(property_id);

-- ----------------------------------------------------------------------------
-- 7. Core Table: payments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  amount numeric(10, 2) NOT NULL CHECK (amount >= 0),
  method text NOT NULL CHECK (method IN ('upi', 'cash', 'razorpay', 'phonepe')),
  direction text NOT NULL DEFAULT 'credit' CHECK (direction IN ('credit', 'refund')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'captured', 'verified', 'failed', 'refunded')),
  reference_no text,
  gateway_order_id text,
  gateway_payment_id text UNIQUE,
  gateway_signature text,
  notes text,
  recorded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_property_created ON public.payments(property_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_booking ON public.payments(booking_id);

-- ----------------------------------------------------------------------------
-- 8. Core Table: webhook_logs (n8n + Razorpay audit trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.webhook_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  booking_id uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  direction text NOT NULL DEFAULT 'outbound' CHECK (direction IN ('outbound', 'inbound')),
  provider text NOT NULL DEFAULT 'n8n' CHECK (provider IN ('n8n', 'razorpay', 'phonepe', 'whatsapp')),
  event_type text NOT NULL,
  endpoint_url text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL CHECK (status IN ('pending', 'delivered', 'failed')),
  response_code integer,
  response_body text,
  attempt_count integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_property_created
  ON public.webhook_logs(property_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 9. Public PII-Safe Availability Function
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_room_unavailable_ranges(
  p_property_slug text,
  p_from date DEFAULT current_date,
  p_to date DEFAULT (current_date + 120)
)
RETURNS TABLE (
  room_id uuid,
  check_in date,
  check_out date
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT b.room_id, b.check_in, b.check_out
  FROM public.bookings b
  INNER JOIN public.properties p ON p.id = b.property_id
  WHERE p.slug = p_property_slug
    AND p.is_active = true
    AND b.status IN ('pending', 'confirmed', 'checked_in')
    AND (b.hold_expires_at IS NULL OR b.hold_expires_at >= now() OR b.status <> 'pending')
    AND b.check_out > p_from
    AND b.check_in < p_to;
$$;

GRANT EXECUTE ON FUNCTION public.get_room_unavailable_ranges(text, date, date) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 10. Row-Level Security (RLS) Policies
-- ----------------------------------------------------------------------------
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;

-- PROPERTIES: public can read active branding/info; only owner can update
DROP POLICY IF EXISTS properties_public_read ON public.properties;
CREATE POLICY properties_public_read ON public.properties
  FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS properties_owner_update ON public.properties;
CREATE POLICY properties_owner_update ON public.properties
  FOR UPDATE TO authenticated
  USING (id = public.auth_user_property_id() AND public.auth_user_role() = 'owner')
  WITH CHECK (id = public.auth_user_property_id() AND public.auth_user_role() = 'owner');

-- PROFILES: users read own profile; owners manage property team; no self role escalation
DROP POLICY IF EXISTS profiles_select_same_property ON public.profiles;
CREATE POLICY profiles_select_same_property ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner'));

DROP POLICY IF EXISTS profiles_owner_manage ON public.profiles;
CREATE POLICY profiles_owner_manage ON public.profiles
  FOR ALL TO authenticated
  USING (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner')
  WITH CHECK (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner');

-- ROOMS: public reads active rooms; only owner creates/updates/deletes
DROP POLICY IF EXISTS rooms_public_read ON public.rooms;
CREATE POLICY rooms_public_read ON public.rooms
  FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS rooms_owner_read_all ON public.rooms;
CREATE POLICY rooms_owner_read_all ON public.rooms
  FOR SELECT TO authenticated
  USING (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner');

DROP POLICY IF EXISTS rooms_owner_write ON public.rooms;
CREATE POLICY rooms_owner_write ON public.rooms
  FOR ALL TO authenticated
  USING (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner')
  WITH CHECK (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner');

-- BOOKINGS:
--   Owner: full access within property
--   Caretaker: read active/recent bookings + insert walk-ins + update check-in/out/payment status
--   Public guests write via server Route Handler using service_role (never direct anon insert with PII)
DROP POLICY IF EXISTS bookings_owner_all ON public.bookings;
CREATE POLICY bookings_owner_all ON public.bookings
  FOR ALL TO authenticated
  USING (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner')
  WITH CHECK (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner');

DROP POLICY IF EXISTS bookings_caretaker_select ON public.bookings;
CREATE POLICY bookings_caretaker_select ON public.bookings
  FOR SELECT TO authenticated
  USING (
    property_id = public.auth_user_property_id()
    AND public.auth_user_role() = 'caretaker'
    AND check_out >= current_date - 7
  );

DROP POLICY IF EXISTS bookings_caretaker_insert ON public.bookings;
CREATE POLICY bookings_caretaker_insert ON public.bookings
  FOR INSERT TO authenticated
  WITH CHECK (
    property_id = public.auth_user_property_id()
    AND public.auth_user_role() = 'caretaker'
    AND source IN ('pos_qr', 'pos_caretaker')
  );

DROP POLICY IF EXISTS bookings_caretaker_update ON public.bookings;
CREATE POLICY bookings_caretaker_update ON public.bookings
  FOR UPDATE TO authenticated
  USING (
    property_id = public.auth_user_property_id()
    AND public.auth_user_role() = 'caretaker'
    AND check_out >= current_date - 1
  )
  WITH CHECK (
    property_id = public.auth_user_property_id()
    AND public.auth_user_role() = 'caretaker'
  );

-- BOOKING_GUESTS: Owner full; Caretaker can insert & view active guests (no delete)
DROP POLICY IF EXISTS booking_guests_owner_all ON public.booking_guests;
CREATE POLICY booking_guests_owner_all ON public.booking_guests
  FOR ALL TO authenticated
  USING (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner')
  WITH CHECK (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner');

DROP POLICY IF EXISTS booking_guests_caretaker_rw ON public.booking_guests;
CREATE POLICY booking_guests_caretaker_rw ON public.booking_guests
  FOR SELECT TO authenticated
  USING (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'caretaker');

DROP POLICY IF EXISTS booking_guests_caretaker_insert ON public.booking_guests;
CREATE POLICY booking_guests_caretaker_insert ON public.booking_guests
  FOR INSERT TO authenticated
  WITH CHECK (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'caretaker');

-- PAYMENTS:
--   Owner: full financial visibility & management
--   Caretaker: can insert walk-in UPI/Cash payments & read ONLY today's shift entries (no monthly history!)
DROP POLICY IF EXISTS payments_owner_all ON public.payments;
CREATE POLICY payments_owner_all ON public.payments
  FOR ALL TO authenticated
  USING (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner')
  WITH CHECK (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner');

DROP POLICY IF EXISTS payments_caretaker_today_select ON public.payments;
CREATE POLICY payments_caretaker_today_select ON public.payments
  FOR SELECT TO authenticated
  USING (
    property_id = public.auth_user_property_id()
    AND public.auth_user_role() = 'caretaker'
    AND created_at::date = current_date
  );

DROP POLICY IF EXISTS payments_caretaker_insert ON public.payments;
CREATE POLICY payments_caretaker_insert ON public.payments
  FOR INSERT TO authenticated
  WITH CHECK (
    property_id = public.auth_user_property_id()
    AND public.auth_user_role() = 'caretaker'
    AND method IN ('upi', 'cash')
    AND direction = 'credit'
  );

-- WEBHOOK_LOGS: Owner-only read/write
DROP POLICY IF EXISTS webhook_logs_owner_all ON public.webhook_logs;
CREATE POLICY webhook_logs_owner_all ON public.webhook_logs
  FOR ALL TO authenticated
  USING (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner')
  WITH CHECK (property_id = public.auth_user_property_id() AND public.auth_user_role() = 'owner');

-- ----------------------------------------------------------------------------
-- 11. Private Storage Bucket for Guest ID Documents
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'guest-ids',
  'guest-ids',
  false,
  5242880, -- 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Scoped policy: path must begin with "{property_id}/"
DROP POLICY IF EXISTS guest_ids_owner_read ON storage.objects;
CREATE POLICY guest_ids_owner_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'guest-ids'
    AND (storage.foldername(name))[1] = public.auth_user_property_id()::text
    AND public.auth_user_role() = 'owner'
  );

DROP POLICY IF EXISTS guest_ids_staff_upload ON storage.objects;
CREATE POLICY guest_ids_staff_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'guest-ids'
    AND (storage.foldername(name))[1] = public.auth_user_property_id()::text
  );
