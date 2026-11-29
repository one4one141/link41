import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const reserved = new Set(["admin", "api", "s", "assets", "link41", "www", "help", "support", "login", "signup", "settings", "analytics", "pricing"]);
const randomSlug = () => crypto.randomUUID().replaceAll("-", "").slice(0, 7);
const FREE_LINK_LIMIT = 25;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const projectUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!projectUrl || !serviceKey) return reply({ error: "Server is not configured" }, 500);
  const db = createClient(projectUrl, serviceKey, { auth: { persistSession: false } });

  async function signedInUser(): Promise<{ id: string } | null> {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\\s+/i, "");
    const anonKey = req.headers.get("apikey") || "";
    if (!token || !anonKey) return null;
    const authClient = createClient(projectUrl, anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data.user) return null;
    return { id: data.user.id };
  }

  async function getPlan(userId: string): Promise<string> {
    await db.from("link41_profiles").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
    const { data, error } = await db.from("link41_profiles").select("plan").eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return data?.plan === "pro" ? "pro" : "free";
  }

  try {
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "resolve") {
      const slug = String(body.slug || "").trim();
      if (!/^[A-Za-z0-9_-]{3,40}$/.test(slug)) return reply({ error: "This short link is invalid." }, 400);
      const { data, error } = await db.from("link41_links").select("id,destination_url,is_active").eq("slug", slug).maybeSingle();
      if (error) throw error;
      if (!data || !data.is_active) return reply({ error: "This Link41 address does not exist or has been disabled." }, 404);
      const agent = req.headers.get("user-agent") || "";
      const ref = req.headers.get("referer") || null;
      const ua = agent.toLowerCase();
      const device = /tablet|ipad/.test(ua) ? "tablet" : /mobile|iphone|android/.test(ua) ? "mobile" : "desktop";
      const country = (req.headers.get("cf-ipcountry") || "").slice(0, 2).toUpperCase();
      await db.from("link41_clicks").insert({ link_id: data.id, referrer: ref, user_agent: agent.slice(0, 500), country: country || null, device_type: device });
      await db.rpc("link41_increment_click", { target_link_id: data.id });
      return reply({ url: data.destination_url });
    }

    const user = await signedInUser();
    if (!user) return reply({ error: "Please sign in to manage your Link41 links." }, 401);
    const plan = await getPlan(user.id);

    if (action === "plan") {
      const { count, error } = await db.from("link41_links").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_active", true);
      if (error) throw error;
      return reply({ plan, activeLinks: count || 0, linkLimit: plan === "pro" ? null : FREE_LINK_LIMIT, proPrice: "£4.99" });
    }

    if (action === "create") {
      const raw = String(body.url || "").trim();
      let destination: URL;
      try { destination = new URL(raw); } catch { return reply({ error: "Enter a valid destination URL." }, 400); }
      if (!["http:", "https:"].includes(destination.protocol)) return reply({ error: "Only http and https links are allowed." }, 400);
      if (raw.length > 2048) return reply({ error: "The destination URL is too long." }, 400);
      let slug = String(body.slug || "").trim();
      if (slug && !/^[A-Za-z0-9_-]{3,40}$/.test(slug)) return reply({ error: "Custom endings must be 3–40 letters, numbers, dashes or underscores." }, 400);
      if (slug && reserved.has(slug.toLowerCase())) return reply({ error: "That custom ending is reserved." }, 400);
      if (plan === "free") {
        const { count, error } = await db.from("link41_links").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_active", true);
        if (error) throw error;
        if ((count || 0) >= FREE_LINK_LIMIT) return reply({ error: "You've reached the 25-link Free plan limit. Upgrade to Link41 Pro for unlimited links." }, 402);
      }
      if (!slug) slug = randomSlug();
      const { data, error } = await db.from("link41_links").insert({ slug, destination_url: destination.toString(), user_id: user.id }).select("id,slug,destination_url,created_at,is_active,click_count").single();
      if (error) {
        if (error.code === "23505") return reply({ error: "That short ending is already taken. Try another." }, 409);
        throw error;
      }
      return reply({ link: data, slug: data.slug, url: data.destination_url });
    }

    if (action === "list") {
      const { data, error } = await db.from("link41_links").select("id,slug,destination_url,created_at,is_active,click_count").eq("user_id", user.id).eq("is_active", true).order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return reply({ links: data || [] });
    }

    if (action === "delete") {
      const id = String(body.id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return reply({ error: "Invalid link ID." }, 400);
      const { data, error } = await db.from("link41_links").update({ is_active: false }).eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) return reply({ error: "Link not found." }, 404);
      return reply({ success: true });
    }

    if (action === "analytics") {
      const range = Math.min(90, Math.max(7, Number(body.range) || 30));
      const since = new Date(Date.now() - range * 86400000).toISOString();
      const { data: owned, error: ownError } = await db.from("link41_links").select("id,slug,click_count").eq("user_id", user.id).eq("is_active", true);
      if (ownError) throw ownError;
      const ids = (owned || []).map((x: any) => x.id);
      if (!ids.length) return reply({ range, total: 0, daily: [], countries: [], devices: [], referrers: [], plan });
      const { data: clicks, error } = await db.from("link41_clicks").select("link_id,clicked_at,referrer,country,device_type").in("link_id", ids).gte("clicked_at", since).order("clicked_at", { ascending: false }).limit(10000);
      if (error) throw error;
      const rows = clicks || [];
      const dayMap = new Map<string, number>();
      const group = (key: string, fallback: string) => {
        const m = new Map<string, number>();
        for (const row of rows) { const value = String((row as any)[key] || fallback); m.set(value, (m.get(value) || 0) + 1); }
        return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a,b) => b.count-a.count).slice(0,10);
      };
      for (let i = range - 1; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        dayMap.set(d.toISOString().slice(0,10), 0);
      }
      for (const row of rows) { const day = String((row as any).clicked_at).slice(0,10); if (dayMap.has(day)) dayMap.set(day, (dayMap.get(day) || 0) + 1); }
      const daily = [...dayMap.entries()].map(([date, count]) => ({ date, count }));
      const detailed = plan === "pro";
      const referrers = detailed ? group("referrer", "Direct / unknown").map(x => ({ ...x, name: (() => { try { return new URL(x.name).hostname; } catch { return x.name; } })() })) : [];
      return reply({
        range, total: rows.length, daily, plan,
        countries: detailed ? group("country", "Unknown") : [],
        devices: detailed ? group("device_type", "Unknown") : [],
        referrers
      });
    }

    return reply({ error: "Unknown action" }, 400);
  } catch (err) {
    console.error(err);
    return reply({ error: "Something went wrong. Please try again." }, 500);
  }
});
