import crypto from "crypto";

export interface DispatchWebhookOptions {
  eventType:
    | "booking.confirmed"
    | "booking.checked_out"
    | "payment.verified"
    | "webhook.test";
  endpointUrl: string | null | undefined;
  propertySlug: string;
  payload: Record<string, unknown>;
}

export interface DispatchWebhookResult {
  status: "delivered" | "failed";
  responseCode: number | null;
  responseBody: string;
  signature: string;
  simulated: boolean;
}

export function signWebhookPayload(rawBody: string, secret: string): string {
  return (
    "sha256=" +
    crypto.createHmac("sha256", secret).update(rawBody).digest("hex")
  );
}

export async function dispatchN8nWebhook(
  opts: DispatchWebhookOptions
): Promise<DispatchWebhookResult> {
  const secret = process.env.N8N_WEBHOOK_SECRET || "dev-unnayan-secret";
  const body = JSON.stringify({
    event: opts.eventType,
    property_slug: opts.propertySlug,
    timestamp: new Date().toISOString(),
    ...opts.payload,
  });
  const signature = signWebhookPayload(body, secret);

  // If no live n8n endpoint URL is configured yet, return simulated delivery record
  if (!opts.endpointUrl) {
    return {
      status: "delivered",
      responseCode: 202,
      responseBody:
        "Simulated delivery — set N8N webhook URL in .env.local or properties table for live WhatsApp dispatch.",
      signature,
      simulated: true,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(opts.endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Unnayan-Event": opts.eventType,
        "X-Unnayan-Signature": signature,
        "X-Unnayan-Property": opts.propertySlug,
      },
      body,
      signal: controller.signal,
    });
    clearTimeout(timer);

    const text = (await res.text()).slice(0, 500);
    return {
      status: res.ok ? "delivered" : "failed",
      responseCode: res.status,
      responseBody: text || (res.ok ? "OK" : "Upstream error"),
      signature,
      simulated: false,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Network error reaching n8n webhook";
    return {
      status: "failed",
      responseCode: null,
      responseBody: message,
      signature,
      simulated: false,
    };
  }
}
