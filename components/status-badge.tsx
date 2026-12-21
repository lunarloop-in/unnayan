import { Badge } from "@/components/ui/badge";
import type {
  BookingSource,
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/lib/types";

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  switch (status) {
    case "checked_in":
      return <Badge variant="success">Checked In</Badge>;
    case "confirmed":
      return <Badge variant="brass">Confirmed</Badge>;
    case "pending":
      return <Badge variant="warning">Pending</Badge>;
    case "checked_out":
      return <Badge variant="mist">Checked Out</Badge>;
    case "cancelled":
      return <Badge variant="danger">Cancelled</Badge>;
  }
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  switch (status) {
    case "paid":
      return <Badge variant="success">Paid Full</Badge>;
    case "deposit_paid":
      return <Badge variant="brass">20% Deposit Paid</Badge>;
    case "pending":
      return <Badge variant="warning">Pending</Badge>;
    case "unpaid":
      return <Badge variant="danger">Unpaid</Badge>;
    case "refunded":
      return <Badge variant="info">Refunded</Badge>;
    case "failed":
      return <Badge variant="danger">Failed</Badge>;
  }
}

export function SourceLabel(source: BookingSource): string {
  switch (source) {
    case "pos_qr":
      return "Walk-In QR";
    case "pos_caretaker":
      return "POS Desk";
    case "whatsapp_online":
      return "WhatsApp";
    case "direct_web":
      return "Direct Web";
  }
}

export function MethodLabel(method: PaymentMethod | null): string {
  switch (method) {
    case "upi":
      return "UPI";
    case "cash":
      return "Cash";
    case "razorpay":
      return "Razorpay";
    case "phonepe":
      return "PhonePe";
    default:
      return "—";
  }
}
