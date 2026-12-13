// CamTech device licensing API
// Deploy as: supabase functions deploy device-licensing
// Required secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
// CAMTECH_OWNER_USER_IDS (comma-separated auth user UUIDs),
// LICENSE_FINGERPRINT_PEPPER (long random secret).
//
// Never expose the service-role key or fingerprint pepper to clients.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const pepper = Deno.env.get("LICENSE_FINGERPRINT_PEPPER")!;
const ownerIds = new Set(
  (Deno.env.get("CAMTECH_OWNER_USER_IDS") ?? "")
    .split(",").map((v) => v.trim()).filter(Boolean),
);

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function authenticate(req: Request) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

async function fingerprintHash(value: unknown) {
  if (typeof value !== "string" || value.length < 16 || value.length > 512) {
    throw new Error("بصمة الجهاز غير صالحة");
  }
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(pepper), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!supabaseUrl || !serviceKey || !pepper) {
    return json({ error: "خدمة التراخيص غير مهيأة على الخادم" }, 503);
  }

  const user = await authenticate(req);
  if (!user) return json({ error: "يلزم تسجيل الدخول" }, 401);

  try {
    const body = await req.json();
    const action = body?.action;

    // Owner-only operations: the owner identity is configured server-side.
    if (["owner_list_devices", "owner_list_companies", "owner_decide_device", "owner_set_seats", "owner_set_license"].includes(action)) {
      if (!ownerIds.has(user.id)) return json({ error: "غير مصرح" }, 403);

      if (action === "owner_list_companies") {
        const { data, error } = await admin
          .from("camtech_companies")
          .select("id, name, created_at")
          .order("created_at", { ascending: false }).limit(500);
        if (error) throw error;
        const { data: licenses, error: licenseError } = await admin
          .from("camtech_device_licenses")
          .select("company_id, status, included_devices, paid_extra_devices, starts_at, expires_at");
        if (licenseError) throw licenseError;
        return json({ companies: data ?? [], licenses: licenses ?? [] });
      }

      if (action === "owner_list_devices") {
        const { data, error } = await admin
          .from("camtech_licensed_devices")
          .select("id, company_id, device_label, platform, status, requested_at, activated_at, last_seen_at")
          .order("requested_at", { ascending: false }).limit(500);
        if (error) throw error;
        return json({ devices: data ?? [] });
      }

      if (action === "owner_decide_device") {
        const { device_id, decision } = body;
        if (typeof device_id !== "string" || !["active", "rejected", "revoked"].includes(decision)) {
          return json({ error: "بيانات القرار غير صحيحة" }, 400);
        }
        const { data: device, error: readError } = await admin
          .from("camtech_licensed_devices").select("id, company_id, status").eq("id", device_id).maybeSingle();
        if (readError) throw readError;
        if (!device) return json({ error: "الجهاز غير موجود" }, 404);

        if (decision === "active") {
          const { data: license, error: licenseError } = await admin
            .from("camtech_device_licenses")
            .select("included_devices, paid_extra_devices, status, starts_at, expires_at")
            .eq("company_id", device.company_id).maybeSingle();
          if (licenseError) throw licenseError;
          if (!license || license.status !== "active" ||
              (license.starts_at && new Date(license.starts_at) > new Date()) ||
              (license.expires_at && new Date(license.expires_at) <= new Date())) {
            return json({ error: "لا يوجد اشتراك فعال لهذا العميل" }, 409);
          }
          const { count, error: countError } = await admin
            .from("camtech_licensed_devices").select("id", { count: "exact", head: true })
            .eq("company_id", device.company_id).eq("status", "active").neq("id", device_id);
          if (countError) throw countError;
          const capacity = Number(license.included_devices) + Number(license.paid_extra_devices);
          if ((count ?? 0) >= capacity) return json({ error: "اكتمل عدد الأجهزة المرخصة لهذا العميل" }, 409);
        }

        const patch: Record<string, unknown> = { status: decision };
        if (decision === "active") patch.activated_at = new Date().toISOString();
        if (decision === "revoked") patch.revoked_at = new Date().toISOString();
        const { error } = await admin.from("camtech_licensed_devices").update(patch).eq("id", device_id);
        if (error) throw error;
        return json({ success: true, device_id, status: decision });
      }

      if (action === "owner_set_license") {
        const { company_id, status, starts_at, expires_at, notes } = body;
        if (typeof company_id !== "string" ||
            !["pending", "active", "suspended", "expired"].includes(status) ||
            (expires_at && starts_at && new Date(expires_at) <= new Date(starts_at))) {
          return json({ error: "بيانات الترخيص غير صحيحة" }, 400);
        }
        const { error } = await admin.from("camtech_device_licenses").upsert({
          company_id, status, starts_at: starts_at || null, expires_at: expires_at || null,
          notes: typeof notes === "string" ? notes.slice(0, 1000) : "",
          updated_at: new Date().toISOString(),
        }, { onConflict: "company_id" });
        if (error) throw error;
        return json({ success: true, company_id, status });
      }

      if (action === "owner_set_seats") {
        const { company_id, included_devices, paid_extra_devices } = body;
        if (typeof company_id !== "string" ||
            !Number.isInteger(included_devices) || included_devices < 1 ||
            !Number.isInteger(paid_extra_devices) || paid_extra_devices < 0) {
          return json({ error: "بيانات عدد الأجهزة غير صحيحة" }, 400);
        }
        const { count, error: countError } = await admin
          .from("camtech_licensed_devices").select("id", { count: "exact", head: true })
          .eq("company_id", company_id).eq("status", "active");
        if (countError) throw countError;
        if ((count ?? 0) > included_devices + paid_extra_devices) {
          return json({ error: "عدد المقاعد الجديد أقل من عدد الأجهزة النشطة حالياً. عطّل جهازاً أولاً." }, 409);
        }
        const { error } = await admin.from("camtech_device_licenses").upsert({
          company_id, included_devices, paid_extra_devices, updated_at: new Date().toISOString(),
        }, { onConflict: "company_id" });
        if (error) throw error;
        return json({ success: true, included_devices, paid_extra_devices });
      }
    }

    if (action === "request_activation") {
      const { company_id, fingerprint, device_label, platform } = body;
      if (typeof company_id !== "string" || company_id.length > 128) {
        return json({ error: "معرّف الشركة غير صحيح" }, 400);
      }
      const { data: membership, error: memberError } = await admin
        .from("camtech_company_members").select("company_id")
        .eq("company_id", company_id).eq("user_id", user.id).eq("is_active", true).maybeSingle();
      if (memberError) throw memberError;
      if (!membership) return json({ error: "ليس لديك صلاحية لهذه الشركة" }, 403);

      const { data: license, error: licenseError } = await admin
        .from("camtech_device_licenses").select("status, starts_at, expires_at")
        .eq("company_id", company_id).maybeSingle();
      if (licenseError) throw licenseError;
      if (!license || license.status !== "active" ||
          (license.starts_at && new Date(license.starts_at) > new Date()) ||
          (license.expires_at && new Date(license.expires_at) <= new Date())) {
        return json({ error: "اشتراك العميل غير فعال" }, 403);
      }

      const hash = await fingerprintHash(fingerprint);
      const allowedPlatforms = ["windows", "android", "ios", "web", "unknown"];
      const safePlatform = allowedPlatforms.includes(platform) ? platform : "unknown";
      const safeLabel = typeof device_label === "string" ? device_label.slice(0, 100) : "جهاز جديد";
      const { data: existing, error: existingError } = await admin
        .from("camtech_licensed_devices").select("id, status")
        .eq("company_id", company_id).eq("device_fingerprint_hash", hash).maybeSingle();
      if (existingError) throw existingError;
      if (existing) {
        if (existing.status === "active") {
          await admin.from("camtech_licensed_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", existing.id);
        }
        return json({ device_id: existing.id, status: existing.status });
      }

      const { data, error } = await admin.from("camtech_licensed_devices").insert({
        company_id, device_fingerprint_hash: hash, device_label: safeLabel,
        platform: safePlatform, status: "pending",
      }).select("id, status").single();
      if (error) throw error;
      return json({ device_id: data.id, status: data.status }, 201);
    }

    if (action === "check_status") {
      const { company_id, fingerprint } = body;
      if (typeof company_id !== "string") return json({ error: "معرّف الشركة غير صحيح" }, 400);
      const { data: membership, error: memberError } = await admin
        .from("camtech_company_members").select("company_id")
        .eq("company_id", company_id).eq("user_id", user.id).eq("is_active", true).maybeSingle();
      if (memberError) throw memberError;
      if (!membership) return json({ error: "ليس لديك صلاحية لهذه الشركة" }, 403);

      const { data: license, error: licenseError } = await admin
        .from("camtech_device_licenses").select("status, starts_at, expires_at")
        .eq("company_id", company_id).maybeSingle();
      if (licenseError) throw licenseError;
      if (!license || license.status !== "active" ||
          (license.starts_at && new Date(license.starts_at) > new Date()) ||
          (license.expires_at && new Date(license.expires_at) <= new Date())) {
        return json({ error: "اشتراك العميل غير فعال" }, 403);
      }

      const hash = await fingerprintHash(fingerprint);
      const { data, error } = await admin.from("camtech_licensed_devices")
        .select("id, status, last_seen_at").eq("company_id", company_id)
        .eq("device_fingerprint_hash", hash).maybeSingle();
      if (error) throw error;
      return json({ device: data ?? null });
    }

    return json({ error: "إجراء غير معروف" }, 400);
  } catch (error) {
    console.error("device-licensing error", error);
    return json({ error: "حدث خطأ أثناء معالجة طلب الترخيص" }, 500);
  }
});
