import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply = (body: unknown, status=200) => new Response(JSON.stringify(body),{status,headers:cors});
const reserved = new Set(["admin","api","s","assets","link41","www","help","support","login","signup","settings","analytics"]);
const randomSlug = () => crypto.randomUUID().replaceAll("-","").slice(0,7);
Deno.serve(async (req) => {
  if(req.method === "OPTIONS") return new Response("ok",{headers:cors});
  if(req.method !== "POST") return reply({error:"Method not allowed"},405);
  const url = Deno.env.get("SUPABASE_URL"); const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url || !key) return reply({error:"Server is not configured"},500);
  const db = createClient(url,key,{auth:{persistSession:false}});
  try {
    const body = await req.json(); const action = String(body.action||"");
    if(action === "create") {
      const raw = String(body.url||"").trim(); let dest: URL;
      try { dest = new URL(raw); } catch { return reply({error:"Enter a valid destination URL."},400); }
      if(!["http:","https:"].includes(dest.protocol)) return reply({error:"Only http and https links are allowed."},400);
      if(raw.length > 2048) return reply({error:"The destination URL is too long."},400);
      let slug = String(body.slug||"").trim();
      if(slug && !/^[A-Za-z0-9_-]{3,40}$/.test(slug)) return reply({error:"Custom endings must be 3–40 letters, numbers, dashes or underscores."},400);
      if(slug && reserved.has(slug.toLowerCase())) return reply({error:"That custom ending is reserved."},400);
      if(!slug) slug = randomSlug();
      const {data,error} = await db.from("link41_links").insert({slug,destination_url:dest.toString()}).select("slug,destination_url").single();
      if(error) { if(error.code === "23505") return reply({error:"That short ending is already taken. Try another."},409); throw error; }
      return reply({slug:data.slug,url:data.destination_url});
    }
    if(action === "resolve") {
      const slug = String(body.slug||"").trim();
      if(!/^[A-Za-z0-9_-]{3,40}$/.test(slug)) return reply({error:"This short link is invalid."},400);
      const {data,error} = await db.from("link41_links").select("id,destination_url,is_active").eq("slug",slug).maybeSingle();
      if(error) throw error; if(!data || !data.is_active) return reply({error:"This Link41 address does not exist or has been disabled."},404);
      const agent = req.headers.get("user-agent")||""; const ref = req.headers.get("referer")||null;
      await db.from("link41_clicks").insert({link_id:data.id,referrer:ref,user_agent:agent.slice(0,500)});
      // Atomic counter increment is handled by a small SQL function (see schema.sql).
      await db.rpc("link41_increment_click",{target_link_id:data.id});
      return reply({url:data.destination_url});
    }
    if(action === "stats") {
      const slug = String(body.slug||"").trim();
      const {data,error} = await db.from("link41_links").select("click_count").eq("slug",slug).maybeSingle();
      if(error) throw error; if(!data) return reply({error:"Link not found"},404);
      return reply({clicks:Number(data.click_count||0)});
    }
    return reply({error:"Unknown action"},400);
  } catch(err) { console.error(err); return reply({error:"Something went wrong. Please try again."},500); }
});
