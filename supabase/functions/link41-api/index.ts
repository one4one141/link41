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
const stripeMode = Deno.env.get("STRIPE_MODE") === "live" ? "live" : "test";

// Prefer country headers supplied by the hosting/proxy layer. If none are
// available, use the forwarded client IP for a country-only lookup. The IP
// is sent to the lookup provider but is never stored in Link41.
const countryCache = new Map<string, string>();
async function detectCountry(req: Request): Promise<string | null> {
  const headerCountry = [
    req.headers.get("cf-ipcountry"),
    req.headers.get("x-country-code"),
    req.headers.get("x-vercel-ip-country"),
    req.headers.get("cloudfront-viewer-country")
  ].find((value) => value && /^[A-Za-z]{2}$/.test(value));
  if (headerCountry) return headerCountry.toUpperCase();

  const forwarded = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "";
  const ip = forwarded.split(",")[0].trim();
  if (!ip || ip.length > 64 || !/^[0-9a-fA-F:.]+$/.test(ip)) return null;
  const cached = countryCache.get(ip);
  if (cached) return cached;

  try {
    const response = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/country/`, {
      signal: AbortSignal.timeout(1800),
      headers: { "Accept": "text/plain" }
    });
    if (!response.ok) return null;
    const country = (await response.text()).trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) return null;
    countryCache.set(ip, country);
    if (countryCache.size > 500) countryCache.clear();
    return country;
  } catch {
    return null;
  }
}
const planField = stripeMode === "live" ? "stripe_live_plan" : "plan";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const projectUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!projectUrl || !serviceKey) return reply({ error: "Server is not configured" }, 500);
  const db = createClient(projectUrl, serviceKey, { auth: { persistSession: false } });

  async function signedInUser(): Promise<{ id: string; email?: string } | null> {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    const anonKey = req.headers.get("apikey") || "";
    if (!token || !anonKey) return null;
    const authClient = createClient(projectUrl, anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data.user) return null;
    return { id: data.user.id, email: data.user.email || undefined };
  }

  async function getPlan(userId: string): Promise<string> {
    await db.from("link41_profiles").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
    const { data, error } = await db.from("link41_profiles").select(planField).eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return data?.[planField] === "pro" ? "pro" : "free";
  }

  try {
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "resolve") {
      const slug = String(body.slug || "").trim();
      if (!/^[A-Za-z0-9_-]{3,40}$/.test(slug)) return reply({ error: "This short link is invalid." }, 400);
      const { data, error } = await db.from("link41_links").select("id,destination_url,is_active,active_from,expires_at").eq("slug", slug).maybeSingle();
      if (error) throw error;
      if (!data || !data.is_active) return reply({ error: "This Link41 address does not exist or has been disabled." }, 404);
      const now = Date.now();
      if (data.active_from && new Date(data.active_from).getTime() > now) return reply({ error: "This Link41 address is scheduled and is not active yet." }, 404);
      if (data.expires_at && new Date(data.expires_at).getTime() <= now) return reply({ error: "This Link41 address has expired." }, 410);
      const agent = req.headers.get("user-agent") || "";
      const ref = req.headers.get("referer") || null;
      const ua = agent.toLowerCase();
      const device = /tablet|ipad/.test(ua) ? "tablet" : /mobile|iphone|android/.test(ua) ? "mobile" : "desktop";
      const country = await detectCountry(req);
      await db.from("link41_clicks").insert({ link_id: data.id, referrer: ref, user_agent: agent.slice(0, 500), country, device_type: device });
      await db.rpc("link41_increment_click", { target_link_id: data.id });
      return reply({ url: data.destination_url });
    }


    if (action === "page_public_get") {
      const slug = String(body.slug || "").trim().toLowerCase();
      if (!/^[a-z0-9_-]{3,35}$/.test(slug)) return reply({ error: "Page not found." }, 404);
      const { data, error } = await db.from("link41_pages").select("id,user_id,slug,title,bio,avatar_url,theme,blocks,published,page_views").eq("slug", slug).eq("published", true).maybeSingle();
      if (error) throw error;
      if (!data || await getPlan(data.user_id) !== "pro") return reply({ error: "Page not found." }, 404);
      await db.from("link41_pages").update({ page_views: (Number((data as any).page_views) || 0) + 1 }).eq("id", data.id);
      return reply({ page: data });
    }
    if (action === "page_click") {
      const slug = String(body.slug || "").trim().toLowerCase();
      const index = Number(body.index);
      if (!/^[a-z0-9_-]{3,35}$/.test(slug) || !Number.isInteger(index) || index < 0 || index > 29) return reply({ error: "Invalid page click." }, 400);
      const { data, error } = await db.from("link41_pages").select("id,user_id,blocks,published").eq("slug", slug).eq("published", true).maybeSingle();
      if (error) throw error;
      if (!data || await getPlan(data.user_id) !== "pro" || !Array.isArray(data.blocks) || !data.blocks[index]) return reply({ error: "Page not found." }, 404);
      await db.from("link41_page_clicks").insert({ page_id: data.id, block_index: index });
      return reply({ success: true });
    }

    const user = await signedInUser();
    if (!user) return reply({ error: "Please sign in to manage your Link41 links." }, 401);
    const plan = await getPlan(user.id);

    if (action === "plan") {
      const { count, error } = await db.from("link41_links").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_active", true);
      if (error) throw error;
      return reply({ plan, activeLinks: count || 0, linkLimit: plan === "pro" ? null : FREE_LINK_LIMIT, proPrice: "£4.99" });
    }

    if (action === "checkout" || action === "billing_portal") {
      if (plan === "pro" && action === "checkout") return reply({ error: "Your Link41 Pro subscription is already active." }, 409);
      const stripeKey = Deno.env.get(stripeMode === "live" ? "STRIPE_LIVE_SECRET_KEY" : "STRIPE_SECRET_KEY");
      const priceId = Deno.env.get(stripeMode === "live" ? "STRIPE_LIVE_PRICE_ID" : "STRIPE_PRICE_ID");
      const customerField = stripeMode === "live" ? "stripe_live_customer_id" : "stripe_customer_id";
      const siteUrl = (Deno.env.get("SITE_URL") || "https://one4one141.github.io/link41").replace(/\/$/, "");
      if (!stripeKey) return reply({ error: "Stripe is not configured on the server." }, 500);
      const { data: profile, error: profileError } = await db.from("link41_profiles")
        .select(customerField).eq("user_id", user.id).maybeSingle();
      if (profileError) throw profileError;
      let customerId = profile?.[customerField] || null;
      const stripeRequest = async (path: string, params: URLSearchParams) => {
        const response = await fetch("https://api.stripe.com/v1/" + path, {
          method: "POST",
          headers: { "Authorization": "Bearer " + stripeKey, "Content-Type": "application/x-www-form-urlencoded" },
          body: params.toString()
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result?.error?.message || "Stripe request failed.");
        return result;
      };
      if (!customerId && user.email) {
        const customer = await stripeRequest("customers", new URLSearchParams({
          email: user.email,
          "metadata[supabase_user_id]": user.id
        }));
        customerId = customer.id;
        const { error } = await db.from("link41_profiles").upsert({
          user_id: user.id, [customerField]: customerId
        }, { onConflict: "user_id" });
        if (error) throw error;
      }
      if (action === "billing_portal") {
        if (!customerId) return reply({ error: "No billing account was found for this user." }, 404);
        const portal = await stripeRequest("billing_portal/sessions", new URLSearchParams({
          customer: customerId,
          return_url: siteUrl + "/#pricing"
        }));
        return reply({ url: portal.url });
      }
      if (!priceId) return reply({ error: "The Link41 Pro price is not configured on the server." }, 500);
      const params = new URLSearchParams({
        mode: "subscription",
        "line_items[0][price]": priceId,
        "line_items[0][quantity]": "1",
        success_url: siteUrl + "/?checkout=success#pricing",
        cancel_url: siteUrl + "/#pricing",
        "client_reference_id": user.id,
        "metadata[supabase_user_id]": user.id,
        "subscription_data[metadata][supabase_user_id]": user.id,
        "allow_promotion_codes": "false",
        "managed_payments[enabled]": "false"
      });
      if (customerId) params.set("customer", customerId);
      else if (user.email) params.set("customer_email", user.email);
      const session = await stripeRequest("checkout/sessions", params);
      return reply({ url: session.url });
    }



    if (action === "page_list") {
      if (plan !== "pro") return reply({ error: "Link41 Pages are available with Link41 Pro." }, 403);
      const { data, error } = await db.from("link41_pages").select("id,slug,title,bio,avatar_url,theme,blocks,published,page_views,created_at,updated_at").eq("user_id", user.id).order("updated_at", { ascending: false });
      if (error) throw error;
      return reply({ pages: data || [] });
    }
    if (action === "page_save") {
      if (plan !== "pro") return reply({ error: "Creating Link41 Pages requires an active Pro subscription." }, 403);
      const id = body.id ? String(body.id) : null;
      const title = String(body.title || "").trim().slice(0,70);
      const slug = String(body.slug || "").trim().toLowerCase();
      const bio = String(body.bio || "").trim().slice(0,240);
      const avatar = String(body.avatar_url || "").trim();
      const theme = ["midnight","light","ocean","sunset","forest","berry"].includes(String(body.theme)) ? String(body.theme) : "midnight";
      const blocks = Array.isArray(body.blocks) ? body.blocks : [];
      if (!title) return reply({ error: "Enter a page title." }, 400);
      if (!/^[a-z0-9_-]{3,35}$/.test(slug) || reserved.has(slug)) return reply({ error: "Choose an available page address (3–35 letters, numbers, dashes or underscores)." }, 400);
      if (avatar && (!/^https?:\/\//i.test(avatar) || avatar.length > 500)) return reply({ error: "Profile image URL must be a valid http or https address." }, 400);
      if (!blocks.length || blocks.length > 30) return reply({ error: "Add between 1 and 30 links to your page." }, 400);
      const cleanBlocks = [];
      for (const item of blocks) {
        const label = String(item?.title || "").trim().slice(0,50);
        const url = String(item?.url || "").trim();
        let parsed: URL;
        try { parsed = new URL(url); } catch { return reply({ error: "Every page link needs a valid URL." }, 400); }
        if (!label || !["http:","https:"].includes(parsed.protocol) || url.length > 500) return reply({ error: "Every page link needs button text and a valid http or https URL." }, 400);
        cleanBlocks.push({ title: label, url: parsed.toString() });
      }
      const published = body.published === true;
      const record = { user_id: user.id, slug, title, bio, avatar_url: avatar || null, theme, blocks: cleanBlocks, published, updated_at: new Date().toISOString() };
      const result = id
        ? await db.from("link41_pages").update(record).eq("id", id).eq("user_id", user.id).select("id,slug,title,bio,avatar_url,theme,blocks,published,page_views,created_at,updated_at").maybeSingle()
        : await db.from("link41_pages").insert(record).select("id,slug,title,bio,avatar_url,theme,blocks,published,page_views,created_at,updated_at").maybeSingle();
      const { data, error } = result;
      if (error?.code === "23505") return reply({ error: "That page address is already in use. Choose another." }, 409);
      if (error) throw error;
      if (!data) return reply({ error: "Page not found." }, 404);
      return reply({ page: data });
    }
    if (action === "page_delete") {
      if (plan !== "pro") return reply({ error: "Managing Link41 Pages requires an active Pro subscription." }, 403);
      const id = String(body.id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return reply({ error: "Invalid page ID." }, 400);
      const { data, error } = await db.from("link41_pages").delete().eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) return reply({ error: "Page not found." }, 404);
      return reply({ success: true });
    }

    if (action === "bulk_create") {
      if (plan !== "pro") return reply({ error: "Bulk link creation is available with Link41 Pro." }, 403);
      const items = Array.isArray(body.links) ? body.links : [];
      if (!items.length) return reply({ error: "Add at least one link to import." }, 400);
      if (items.length > 200) return reply({ error: "You can import a maximum of 200 links at a time." }, 400);
      const results: Array<{ row: number; success: boolean; slug?: string; url?: string; error?: string }> = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i] || {};
        const raw = String(item.url || "").trim();
        let destination: URL;
        try { destination = new URL(raw); } catch { results.push({ row: Number(item.row) || i + 2, success: false, error: "Enter a valid destination URL." }); continue; }
        if (!["http:", "https:"].includes(destination.protocol) || raw.length > 2048) {
          results.push({ row: i + 2, success: false, error: "Only http/https URLs up to 2,048 characters are allowed." }); continue;
        }
        let slug = String(item.slug || "").trim();
        if (slug && !/^[A-Za-z0-9_-]{3,40}$/.test(slug)) {
          results.push({ row: i + 2, success: false, error: "Alias must be 3–40 letters, numbers, dashes or underscores." }); continue;
        }
        if (slug && reserved.has(slug.toLowerCase())) {
          results.push({ row: i + 2, success: false, error: "That custom ending is reserved." }); continue;
        }
        if (!slug) slug = randomSlug();
        const { data, error } = await db.from("link41_links").insert({
          slug, destination_url: destination.toString(), user_id: user.id
        }).select("slug,destination_url").single();
        if (error) {
          results.push({ row: i + 2, success: false, error: error.code === "23505" ? "That alias is already taken." : "Could not save this link." });
          continue;
        }
        results.push({ row: Number(item.row) || i + 2, success: true, slug: data.slug, url: data.destination_url });
      }
      return reply({ results, created: results.filter(r => r.success).length, failed: results.filter(r => !r.success).length });
    }

    if (action === "create") {
      const raw = String(body.url || "").trim();
      let destination: URL;
      try { destination = new URL(raw); } catch { return reply({ error: "Enter a valid destination URL." }, 400); }
      if (!["http:", "https:"].includes(destination.protocol)) return reply({ error: "Only http and https links are allowed." }, 400);
      if (raw.length > 2048) return reply({ error: "The destination URL is too long." }, 400);
      const activeFromRaw = body.active_from ? String(body.active_from) : null;
      const expiresAtRaw = body.expires_at ? String(body.expires_at) : null;
      if ((activeFromRaw || expiresAtRaw) && plan !== "pro") return reply({ error: "Link scheduling is available with Link41 Pro." }, 403);
      const activeFrom = activeFromRaw ? new Date(activeFromRaw) : null;
      const expiresAt = expiresAtRaw ? new Date(expiresAtRaw) : null;
      if ((activeFromRaw && Number.isNaN(activeFrom!.getTime())) || (expiresAtRaw && Number.isNaN(expiresAt!.getTime()))) return reply({ error: "Please provide valid scheduling dates." }, 400);
      if (expiresAt && expiresAt.getTime() <= Date.now()) return reply({ error: "The expiry date must be in the future." }, 400);
      if (activeFrom && expiresAt && activeFrom.getTime() >= expiresAt.getTime()) return reply({ error: "The expiry date must be after the start date." }, 400);
      let slug = String(body.slug || "").trim();
      if (slug && !/^[A-Za-z0-9_-]{3,40}$/.test(slug)) return reply({ error: "Custom endings must be 3–40 letters, numbers, dashes or underscores." }, 400);
      if (slug && reserved.has(slug.toLowerCase())) return reply({ error: "That custom ending is reserved." }, 400);
      if (plan === "free") {
        const { count, error } = await db.from("link41_links").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_active", true);
        if (error) throw error;
        if ((count || 0) >= FREE_LINK_LIMIT) return reply({ error: "You've reached the 25-link Free plan limit. Upgrade to Link41 Pro for unlimited links." }, 402);
      }
      if (!slug) slug = randomSlug();
      const { data, error } = await db.from("link41_links").insert({ slug, destination_url: destination.toString(), user_id: user.id, active_from: activeFrom?.toISOString() || null, expires_at: expiresAt?.toISOString() || null }).select("id,slug,destination_url,created_at,is_active,click_count,active_from,expires_at").single();
      if (error) {
        if (error.code === "23505") return reply({ error: "That short ending is already taken. Try another." }, 409);
        throw error;
      }
      return reply({ link: data, slug: data.slug, url: data.destination_url });
    }

    if (action === "list") {
      const { data, error } = await db.from("link41_links").select("id,slug,destination_url,created_at,is_active,click_count,active_from,expires_at").eq("user_id", user.id).eq("is_active", true).order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return reply({ links: data || [] });
    }

    if (action === "update") {
      const id = String(body.id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return reply({ error: "Invalid link ID." }, 400);
      const raw = String(body.url || "").trim();
      let destination: URL;
      try { destination = new URL(raw); } catch { return reply({ error: "Enter a valid destination URL." }, 400); }
      if (!["http:", "https:"].includes(destination.protocol)) return reply({ error: "Only http and https links are allowed." }, 400);
      if (raw.length > 2048) return reply({ error: "The destination URL is too long." }, 400);
      const slug = String(body.slug || "").trim();
      if (!/^[A-Za-z0-9_-]{3,40}$/.test(slug)) return reply({ error: "Aliases must be 3–40 letters, numbers, dashes or underscores." }, 400);
      if (reserved.has(slug.toLowerCase())) return reply({ error: "That custom ending is reserved." }, 400);
      const hasSchedule = Object.prototype.hasOwnProperty.call(body, "active_from") || Object.prototype.hasOwnProperty.call(body, "expires_at");
      if (hasSchedule && plan !== "pro") return reply({ error: "Editing link schedules is available with Link41 Pro." }, 403);
      const activeFromRaw = hasSchedule && body.active_from ? String(body.active_from) : null;
      const expiresAtRaw = hasSchedule && body.expires_at ? String(body.expires_at) : null;
      const activeFrom = activeFromRaw ? new Date(activeFromRaw) : null;
      const expiresAt = expiresAtRaw ? new Date(expiresAtRaw) : null;
      if ((activeFromRaw && Number.isNaN(activeFrom!.getTime())) || (expiresAtRaw && Number.isNaN(expiresAt!.getTime()))) return reply({ error: "Please provide valid scheduling dates." }, 400);
      if (expiresAt && expiresAt.getTime() <= Date.now()) return reply({ error: "The expiry date must be in the future." }, 400);
      if (activeFrom && expiresAt && activeFrom.getTime() >= expiresAt.getTime()) return reply({ error: "The expiry date must be after the start date." }, 400);
      const updates: Record<string, unknown> = { slug, destination_url: destination.toString() };
      if (hasSchedule) {
        updates.active_from = activeFrom?.toISOString() || null;
        updates.expires_at = expiresAt?.toISOString() || null;
      }
      const { data, error } = await db.from("link41_links").update(updates)
        .eq("id", id).eq("user_id", user.id)
        .select("id,slug,destination_url,created_at,is_active,click_count,active_from,expires_at").maybeSingle();
      if (error) {
        if (error.code === "23505") return reply({ error: "That short alias is already in use. Please choose another." }, 409);
        throw error;
      }
      if (!data) return reply({ error: "Link not found." }, 404);
      return reply({ success: true, link: data });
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
