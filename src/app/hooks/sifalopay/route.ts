const MAX_TIMESTAMP_AGE_SECONDS = 300;

export function GET() {
  return Response.json({ status: "ok", endpoint: "sifalopay-webhook" });
}

function hexDigest(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

export async function POST(request: Request) {
  const secret = process.env.SIFALO_WEBHOOK_SECRET ?? process.env.WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook is not configured", { status: 503 });

  const timestamp = request.headers.get("x-sifalo-timestamp") ?? "";
  const signature = request.headers.get("x-sifalo-signature") ?? "";
  const rawBody = await request.text();
  const timestampNumber = Number(timestamp);

  if (!timestamp || !Number.isFinite(timestampNumber) || Math.abs(Date.now() / 1000 - timestampNumber) > MAX_TIMESTAMP_AGE_SECONDS) {
    return new Response("Invalid webhook timestamp", { status: 401 });
  }

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = hexDigest(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${rawBody}`)));
  const expected = `v1=${digest}`;

  if (!constantTimeEqual(expected, signature)) return new Response("Invalid webhook signature", { status: 401 });

  const payload = JSON.parse(rawBody) as { status?: string; code?: number; event_id?: string };
  if (payload.status === "success" && Number(payload.code) === 601) {
    // Subscription fulfillment will be connected after the staging flow is verified.
    console.info("SifaloPay payment verified", { eventId: payload.event_id });
  }

  return Response.json({ received: true });
}
