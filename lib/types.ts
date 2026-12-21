export type UserRole = "owner" | "caretaker";

export type BookingSource =
  | "pos_qr"
  | "pos_caretaker"
  | "whatsapp_online"
  | "direct_web";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "checked_in"
  | "checked_out"
  | "cancelled";

export type PaymentStatus =
  | "unpaid"
  | "deposit_paid"
  | "pending"
  | "paid"
  | "refunded"
  | "failed";

export type PaymentMethod = "upi" | "cash" | "razorpay" | "phonepe";

export type IdDocumentType =
  | "aadhaar"
  | "passport"
  | "driving_license"
  | "voter_id";

export interface PropertyRecord {
  id: string;
  name: string;
  slug: string;
  custom_domain: string | null;
  tagline: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  phone: string | null;
  email: string | null;
  upi_id: string | null;
  logo_url: string | null;
  primary_color: string;
  accent_color: string;
  check_in_time: string;
  check_out_time: string;
  gst_rate: number;
  online_deposit_percent: number;
  whole_villa_price: number;
  owner_email: string;
  caretaker_pin: string;
  whatsapp_number: string | null;
  whatsapp_webhook_url: string | null;
  review_webhook_url: string | null;
  google_review_url: string | null;
  map_pin_url: string | null;
  is_active: boolean;
}

export interface RoomRecord {
  id: string;
  property_id: string;
  name: string;
  slug: string;
  room_number: string | null;
  category: string;
  short_description: string;
  description: string;
  price_per_night: number;
  max_guests: number;
  size_sqft: number | null;
  bed_config: string | null;
  amenities: string[];
  photos: string[];
  is_featured: boolean;
  display_order: number;
  is_active: boolean;
}

export interface BookingGuestRecord {
  id: string;
  property_id: string;
  booking_id: string;
  full_name: string;
  age: number | null;
  is_primary: boolean;
  id_type: IdDocumentType | null;
  id_last4: string | null;
  id_document_path: string | null;
  created_at: string;
}

export interface BookingRecord {
  id: string;
  booking_code: string;
  property_id: string;
  room_id: string;
  room_ids: string[];
  is_whole_villa: boolean;
  room_name?: string;
  room_number?: string | null;
  source: BookingSource;
  status: BookingStatus;
  check_in: string;
  check_out: string;
  nights: number;
  adults_count: number;
  children_count: number;
  subtotal_amount: number;
  gst_amount: number;
  discount_amount: number;
  total_amount: number;
  deposit_amount: number;
  paid_amount: number;
  balance_due: number;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  primary_guest_name: string;
  primary_guest_phone: string;
  primary_guest_email: string | null;
  primary_guest_address: string | null;
  notes: string | null;
  hold_expires_at: string | null;
  checked_in_at: string | null;
  checked_out_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  review_sent_at: string | null;
  created_at: string;
  guests?: BookingGuestRecord[];
}

export interface PaymentRecord {
  id: string;
  property_id: string;
  booking_id: string;
  booking_code?: string;
  guest_name?: string;
  room_name?: string;
  amount: number;
  method: PaymentMethod;
  direction: "credit" | "refund";
  status: "pending" | "captured" | "verified" | "failed" | "refunded";
  reference_no: string | null;
  gateway_order_id: string | null;
  gateway_payment_id: string | null;
  notes: string | null;
  recorded_by_name?: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface WebhookLogRecord {
  id: string;
  property_id: string;
  booking_id: string | null;
  booking_code?: string | null;
  direction: "outbound" | "inbound";
  provider: "n8n" | "razorpay" | "phonepe" | "whatsapp";
  event_type: string;
  endpoint_url: string | null;
  payload: Record<string, unknown>;
  status: "pending" | "delivered" | "failed";
  response_code: number | null;
  response_body: string | null;
  attempt_count: number;
  created_at: string;
}

export interface StaffProfile {
  id: string;
  property_id: string;
  full_name: string;
  email: string | null;
  role: UserRole;
  phone: string | null;
  is_active: boolean;
}

export interface UnavailableDateRange {
  room_id: string;
  check_in: string;
  check_out: string;
}

export type GalleryMediaType = "photo" | "video";

export type GalleryCategory = "Architecture" | "Suites" | "Nature" | "Experiences";

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  category: GalleryCategory;
  type: GalleryMediaType;
  src: string;
  poster?: string;
  duration?: string;
  featured?: boolean;
}
