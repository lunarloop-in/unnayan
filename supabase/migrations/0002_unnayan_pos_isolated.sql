-- ============================================================================
-- Unnayan Homes POS — ISOLATED Multi-Tenant Schema (prefix: upos_)
-- Completely separate from existing tables (properties, rooms, bookings, etc.)
-- and existing buckets (guest-ids, property-media, property-assets).
--
-- Dedicated Tables:
--   public.upos_properties
--   public.upos_profiles
--   public.upos_rooms
--   public.upos_bookings
--   public.upos_booking_guests
--   public.upos_payments
--   public.upos_gallery_items
--   public.upos_webhook_logs
--
-- Dedicated Storage Buckets:
--   upos-guest-ids  (private, 5 MB limit)
--   upos-media      (public, 25 MB limit)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ----------------------------------------------------------------------------
-- 1. Utility trigger function
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upos_set_updated_at()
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
-- 2. upos_properties
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.upos_properties (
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
  caretaker_pin text NOT NULL DEFAULT '1234',
  whatsapp_number text,
  whatsapp_webhook_url text,
  review_webhook_url text,
  google_review_url text,
  map_pin_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_upos_properties_updated_at ON public.upos_properties;
CREATE TRIGGER trg_upos_properties_updated_at
  BEFORE UPDATE ON public.upos_properties
  FOR EACH ROW EXECUTE FUNCTION public.upos_set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. upos_profiles (Owner / Caretaker role isolation)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.upos_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES public.upos_properties(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text,
  role text NOT NULL CHECK (role IN ('owner', 'caretaker')),
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_upos_profiles_property ON public.upos_profiles(property_id);

DROP TRIGGER IF EXISTS trg_upos_profiles_updated_at ON public.upos_profiles;
CREATE TRIGGER trg_upos_profiles_updated_at
  BEFORE UPDATE ON public.upos_profiles
  FOR EACH ROW EXECUTE FUNCTION public.upos_set_updated_at();

-- SECURITY DEFINER helpers scoped strictly to upos_profiles
CREATE OR REPLACE FUNCTION public.upos_auth_property_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.property_id
  FROM public.upos_profiles p
  WHERE p.id = auth.uid() AND p.is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.upos_auth_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.role
  FROM public.upos_profiles p
  WHERE p.id = auth.uid() AND p.is_active = true
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- 4. upos_rooms
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.upos_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.upos_properties(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  room_number text,
  category text NOT NULL DEFAULT 'Suite',
  short_description text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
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

CREATE INDEX IF NOT EXISTS idx_upos_rooms_property_active ON public.upos_rooms(property_id, is_active);

DROP TRIGGER IF EXISTS trg_upos_rooms_updated_at ON public.upos_rooms;
CREATE TRIGGER trg_upos_rooms_updated_at
  BEFORE UPDATE ON public.upos_rooms
  FOR EACH ROW EXECUTE FUNCTION public.upos_set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. upos_bookings (single, multi-room & Whole Villa + 20% online deposit)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.upos_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code text NOT NULL UNIQUE,
  property_id uuid NOT NULL REFERENCES public.upos_properties(id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES public.upos_rooms(id) ON DELETE RESTRICT,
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
  CONSTRAINT chk_upos_booking_dates CHECK (check_out > check_in)
);

-- Zero double-booking exclusion constraint for primary room slot
ALTER TABLE public.upos_bookings
  DROP CONSTRAINT IF EXISTS upos_no_overlapping_active_bookings;

ALTER TABLE public.upos_bookings
  ADD CONSTRAINT upos_no_overlapping_active_bookings
  EXCLUDE USING gist (
    room_id WITH =,
    daterange(check_in, check_out, '[)') WITH &&
  )
  WHERE (status IN ('pending', 'confirmed', 'checked_in'));

CREATE INDEX IF NOT EXISTS idx_upos_bookings_property_dates
  ON public.upos_bookings(property_id, check_in, check_out);
CREATE INDEX IF NOT EXISTS idx_upos_bookings_status
  ON public.upos_bookings(property_id, status);
CREATE INDEX IF NOT EXISTS idx_upos_bookings_room_ids
  ON public.upos_bookings USING gin (room_ids);

DROP TRIGGER IF EXISTS trg_upos_bookings_updated_at ON public.upos_bookings;
CREATE TRIGGER trg_upos_bookings_updated_at
  BEFORE UPDATE ON public.upos_bookings
  FOR EACH ROW EXECUTE FUNCTION public.upos_set_updated_at();

-- Helper: expire stale online holds
CREATE OR REPLACE FUNCTION public.upos_expire_stale_holds(p_property_id uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE public.upos_bookings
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
-- 6. upos_booking_guests
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.upos_booking_guests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.upos_properties(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL REFERENCES public.upos_bookings(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  age integer CHECK (age IS NULL OR (age >= 0 AND age <= 120)),
  is_primary boolean NOT NULL DEFAULT false,
  id_type text CHECK (id_type IN ('aadhaar', 'passport', 'driving_license', 'voter_id')),
  id_last4 text,
  id_document_path text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_upos_guests_booking ON public.upos_booking_guests(booking_id);
CREATE INDEX IF NOT EXISTS idx_upos_guests_property ON public.upos_booking_guests(property_id);

-- ----------------------------------------------------------------------------
-- 7. upos_payments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.upos_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.upos_properties(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL REFERENCES public.upos_bookings(id) ON DELETE CASCADE,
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

CREATE INDEX IF NOT EXISTS idx_upos_payments_property_created
  ON public.upos_payments(property_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_upos_payments_booking ON public.upos_payments(booking_id);

-- ----------------------------------------------------------------------------
-- 8. upos_gallery_items (Photos & Videos Gallery)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.upos_gallery_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.upos_properties(id) ON DELETE CASCADE,
  title text NOT NULL,
  caption text NOT NULL DEFAULT '',
  category text NOT NULL CHECK (category IN ('Architecture', 'Suites', 'Nature', 'Experiences')),
  type text NOT NULL CHECK (type IN ('photo', 'video')),
  src text NOT NULL DEFAULT '',
  poster text,
  duration text,
  featured boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_upos_gallery_property ON public.upos_gallery_items(property_id, display_order);

-- ----------------------------------------------------------------------------
-- 9. upos_webhook_logs (n8n + Razorpay audit trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.upos_webhook_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.upos_properties(id) ON DELETE CASCADE,
  booking_id uuid REFERENCES public.upos_bookings(id) ON DELETE SET NULL,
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

CREATE INDEX IF NOT EXISTS idx_upos_webhook_logs_property_created
  ON public.upos_webhook_logs(property_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 10. Public PII-Safe Availability RPC (supports multi-room & Whole Villa!)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upos_get_room_unavailable_ranges(
  p_property_slug text,
  p_from date DEFAULT current_date,
  p_to date DEFAULT (current_date + 180)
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
  SELECT rid AS room_id, b.check_in, b.check_out
  FROM public.upos_bookings b
  INNER JOIN public.upos_properties p ON p.id = b.property_id
  CROSS JOIN LATERAL unnest(
    CASE
      WHEN array_length(b.room_ids, 1) > 0 THEN b.room_ids
      ELSE ARRAY[b.room_id]
    END
  ) AS rid
  WHERE p.slug = p_property_slug
    AND p.is_active = true
    AND b.status IN ('pending', 'confirmed', 'checked_in')
    AND (b.hold_expires_at IS NULL OR b.hold_expires_at >= now() OR b.status <> 'pending')
    AND b.check_out > p_from
    AND b.check_in < p_to;
$$;

GRANT EXECUTE ON FUNCTION public.upos_get_room_unavailable_ranges(text, date, date) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 11. Row-Level Security Policies (isolated to upos_* tables)
-- ----------------------------------------------------------------------------
ALTER TABLE public.upos_properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upos_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upos_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upos_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upos_booking_guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upos_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upos_gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upos_webhook_logs ENABLE ROW LEVEL SECURITY;

-- Public read policies (no PII exposed)
DROP POLICY IF EXISTS upos_properties_public_read ON public.upos_properties;
CREATE POLICY upos_properties_public_read ON public.upos_properties
  FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS upos_properties_owner_update ON public.upos_properties;
CREATE POLICY upos_properties_owner_update ON public.upos_properties
  FOR UPDATE TO authenticated
  USING (id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner')
  WITH CHECK (id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner');

DROP POLICY IF EXISTS upos_profiles_select ON public.upos_profiles;
CREATE POLICY upos_profiles_select ON public.upos_profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner'));

DROP POLICY IF EXISTS upos_profiles_owner_all ON public.upos_profiles;
CREATE POLICY upos_profiles_owner_all ON public.upos_profiles
  FOR ALL TO authenticated
  USING (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner')
  WITH CHECK (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner');

DROP POLICY IF EXISTS upos_rooms_public_read ON public.upos_rooms;
CREATE POLICY upos_rooms_public_read ON public.upos_rooms
  FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS upos_rooms_owner_all ON public.upos_rooms;
CREATE POLICY upos_rooms_owner_all ON public.upos_rooms
  FOR ALL TO authenticated
  USING (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner')
  WITH CHECK (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner');

DROP POLICY IF EXISTS upos_gallery_public_read ON public.upos_gallery_items;
CREATE POLICY upos_gallery_public_read ON public.upos_gallery_items
  FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS upos_gallery_owner_all ON public.upos_gallery_items;
CREATE POLICY upos_gallery_owner_all ON public.upos_gallery_items
  FOR ALL TO authenticated
  USING (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner')
  WITH CHECK (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner');

DROP POLICY IF EXISTS upos_bookings_owner_all ON public.upos_bookings;
CREATE POLICY upos_bookings_owner_all ON public.upos_bookings
  FOR ALL TO authenticated
  USING (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner')
  WITH CHECK (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner');

DROP POLICY IF EXISTS upos_bookings_caretaker_select ON public.upos_bookings;
CREATE POLICY upos_bookings_caretaker_select ON public.upos_bookings
  FOR SELECT TO authenticated
  USING (
    property_id = public.upos_auth_property_id()
    AND public.upos_auth_role() = 'caretaker'
    AND check_out >= current_date - 7
  );

DROP POLICY IF EXISTS upos_bookings_caretaker_update ON public.upos_bookings;
CREATE POLICY upos_bookings_caretaker_update ON public.upos_bookings
  FOR UPDATE TO authenticated
  USING (
    property_id = public.upos_auth_property_id()
    AND public.upos_auth_role() = 'caretaker'
  )
  WITH CHECK (
    property_id = public.upos_auth_property_id()
    AND public.upos_auth_role() = 'caretaker'
  );

DROP POLICY IF EXISTS upos_guests_owner_all ON public.upos_booking_guests;
CREATE POLICY upos_guests_owner_all ON public.upos_booking_guests
  FOR ALL TO authenticated
  USING (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner')
  WITH CHECK (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner');

DROP POLICY IF EXISTS upos_payments_owner_all ON public.upos_payments;
CREATE POLICY upos_payments_owner_all ON public.upos_payments
  FOR ALL TO authenticated
  USING (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner')
  WITH CHECK (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner');

DROP POLICY IF EXISTS upos_payments_caretaker_insert ON public.upos_payments;
CREATE POLICY upos_payments_caretaker_insert ON public.upos_payments
  FOR INSERT TO authenticated
  WITH CHECK (
    property_id = public.upos_auth_property_id()
    AND public.upos_auth_role() = 'caretaker'
    AND method IN ('upi', 'cash')
    AND direction = 'credit'
  );

DROP POLICY IF EXISTS upos_webhook_logs_owner_all ON public.upos_webhook_logs;
CREATE POLICY upos_webhook_logs_owner_all ON public.upos_webhook_logs
  FOR ALL TO authenticated
  USING (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner')
  WITH CHECK (property_id = public.upos_auth_property_id() AND public.upos_auth_role() = 'owner');

-- ----------------------------------------------------------------------------
-- 12. Dedicated Storage Buckets (separate from previous project!)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'upos-guest-ids',
    'upos-guest-ids',
    false,
    5242880, -- 5 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  ),
  (
    'upos-media',
    'upos-media',
    true,
    26214400, -- 25 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']
  )
ON CONFLICT (id) DO NOTHING;

-- Scoped storage policies strictly for upos-guest-ids & upos-media
DROP POLICY IF EXISTS upos_guest_ids_owner_read ON storage.objects;
CREATE POLICY upos_guest_ids_owner_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'upos-guest-ids'
    AND (storage.foldername(name))[1] = public.upos_auth_property_id()::text
    AND public.upos_auth_role() = 'owner'
  );

DROP POLICY IF EXISTS upos_guest_ids_staff_upload ON storage.objects;
CREATE POLICY upos_guest_ids_staff_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'upos-guest-ids'
    AND (storage.foldername(name))[1] = public.upos_auth_property_id()::text
  );

DROP POLICY IF EXISTS upos_media_public_read ON storage.objects;
CREATE POLICY upos_media_public_read ON storage.objects
  FOR SELECT
  USING (bucket_id = 'upos-media');

DROP POLICY IF EXISTS upos_media_owner_write ON storage.objects;
CREATE POLICY upos_media_owner_write ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'upos-media'
    AND public.upos_auth_role() = 'owner'
  );
