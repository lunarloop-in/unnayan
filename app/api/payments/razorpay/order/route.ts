import { NextResponse } from "next/server";
import { z } from "zod";
import { createRazorpayOrder } from "@/lib/razorpay";

const orderSchema = z.object({
  amount: z.number().positive(),
  receipt: z.string().min(1).max(40),
  notes: z.record(z.string(), z.string()).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid order request" }, { status: 400 });
    }

    const order = await createRazorpayOrder(
      parsed.data.amount,
      parsed.data.receipt,
      parsed.data.notes ?? {}
    );
    return NextResponse.json(order);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Order creation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
