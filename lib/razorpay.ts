import crypto from "crypto";

export interface RazorpayOrderResult {
  orderId: string;
  amountPaise: number;
  currency: "INR";
  keyId: string | null;
  mode: "live" | "sandbox";
}

export function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export async function createRazorpayOrder(
  amountInr: number,
  receipt: string,
  notes: Record<string, string>
): Promise<RazorpayOrderResult> {
  const amountPaise = Math.round(amountInr * 100);
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return {
      orderId: `order_sim_${Date.now()}`,
      amountPaise,
      currency: "INR",
      keyId: null,
      mode: "sandbox",
    };
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt,
      notes,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Razorpay order error (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as { id: string; amount: number };
  return {
    orderId: data.id,
    amountPaise: data.amount,
    currency: "INR",
    keyId,
    mode: "live",
  };
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string
): boolean {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signature, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
