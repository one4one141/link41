import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function hex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function validStripeSignature(payload: string, header: string, secret: string): Promise<boolean> {
  const parts = Object.fromEntries(header.split(",").map((part) => {
    const i = part.indexOf("=");
    return [part.slice(0, i), part.slice(i + 1)];
  }));
  const timestamp = Number(parts.t);
  const signatures = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!timestamp || Math.abs(Date.now() / 1000 - timestamp) > 300 || !signatures.length) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(timestamp + "." + payload)));
  const expected = hex(digest);
  return signatures.some((candidate) => {
    if (candidate.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < expected.length; i++) diff |= candidate.charCodeAt(i) ^ expected.charCodeAt(i);
    return diff === 0;
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const projectUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || !projectUrl || !serviceKey) return json({ error: "Webhook is not configured" }, 500);

  const payload = await req.text();
  const signature = req.headers.get("stripe-signature") || "";
  if (!await validStripeSignature(payload, signature, secret)) {
    return json({ error: "Invalid Stripe signature" }, 400);
  }

  try {
    const event = JSON.parse(payload);
    const object = event.data?.object || {};
    const db = createClient(projectUrl, serviceKey, { auth: { persistSession: false } });

    if (event.type === "checkout.session.completed") {
      const userId = object.metadata?.supabase_user_id || object.client_reference_id;
      const customerId = typeof object.customer === "string" ? object.customer : object.customer?.id;
      const subscriptionId = typeof object.subscription === "string" ? object.subscription : object.subscription?.id;
      if (userId && customerId) {
        const paid = object.payment_status === "paid" || object.payment_status === "no_payment_required";
        const { error } = await db.from("link41_profiles").upsert({
          user_id: userId,
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId || null,
          subscription_status: paid ? "active" : "incomplete",
          plan: paid ? "pro" : "free",
          updated_at: new Date().toISOString()
        }, { onConflict: "user_id" });
        if (error) throw error;
      }
    }

    if (event.type === "customer.subscription.created" ||
        event.type === "customer.subscription.updated" ||
        event.type === "customer.subscription.deleted") {
      const customerId = typeof object.customer === "string" ? object.customer : object.customer?.id;
      const userId = object.metadata?.supabase_user_id;
      let query = db.from("link41_profiles").select("user_id").limit(1);
      if (userId) query = query.eq("user_id", userId);
      else if (customerId) query = query.eq("stripe_customer_id", customerId);
      else return json({ received: true });
      const { data: profile, error: findError } = await query.maybeSingle();
      if (findError) throw findError;
      if (profile?.user_id) {
        const status = event.type === "customer.subscription.deleted" ? "canceled" : String(object.status || "incomplete");
        const pro = ["active", "trialing", "past_due"].includes(status);
        const periodEnd = object.current_period_end ? new Date(object.current_period_end * 1000).toISOString() : null;
        const { error } = await db.from("link41_profiles").upsert({
          user_id: profile.user_id,
          stripe_customer_id: customerId,
          stripe_subscription_id: object.id || null,
          subscription_status: status,
          plan: pro ? "pro" : "free",
          current_period_end: periodEnd,
          updated_at: new Date().toISOString()
        }, { onConflict: "user_id" });
        if (error) throw error;
      }
    }

    if (event.type === "invoice.payment_failed") {
      const customerId = typeof object.customer === "string" ? object.customer : object.customer?.id;
      if (customerId) {
        const { error } = await db.from("link41_profiles").update({
          subscription_status: "past_due",
          updated_at: new Date().toISOString()
        }).eq("stripe_customer_id", customerId);
        if (error) throw error;
      }
    }

    return json({ received: true });
  } catch (error) {
    console.error("Stripe webhook processing failed", error);
    return json({ error: "Webhook processing failed" }, 500);
  }
});
