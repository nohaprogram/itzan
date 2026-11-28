// وظيفة Vercel: دخول المعلمات بالاسم + رمز من ٦ أرقام.
// أول دخول بالرمز العام الذي تضعه الموجهة، وتُلزَم المعلمة باختيار رمزها الخاص في الخطوة نفسها قبل أن تُعطى جلسة.
// أسماء المعلمات لا تُرسل للمتصفح: تكتب المعلمة اسمها ويُطابق هنا.
// تستخدم المفتاح السري SUPABASE_SERVICE_KEY (نفس المستخدم في api/staff.js) ولا يظهر للمتصفح.
const crypto = require("crypto");
const URL_ = process.env.SUPABASE_URL || "https://dhvcrpidxpoyftxfltca.supabase.co";
const ANON = process.env.SUPABASE_ANON_KEY || "sb_publishable_T4bnZP02hm4trJNQ7cTxXw_2iRdrd6F";
const SVC = process.env.SUPABASE_SERVICE_KEY;
const DOM = "@teachers.example.com";
const MAXFAIL = 5, IPFAIL = 20, LOCKMS = 15 * 60 * 1000;
const DAYFAIL = 15, DAYMS = 24 * 60 * 60 * 1000; // بعد ١٥ محاولة خاطئة خلال يوم: إيقاف ٢٤ ساعة

const J = (res, code, o) => { res.statusCode = code; res.setHeader("Content-Type", "application/json"); res.setHeader("Cache-Control", "no-store"); res.end(JSON.stringify(o)); };
const H = () => ({ apikey: SVC, Authorization: "Bearer " + SVC, "Content-Type": "application/json" });
const codeOk = c => /^[0-9]{6}$/.test(String(c || ""));      // الرموز الجديدة: ٦ أرقام
const codeIn = c => /^[0-9]{4,6}$/.test(String(c || ""));     // للدخول: نقبل رموز ٤ أرقام القديمة مؤقتًا ثم نُلزم بالتغيير
const weakCode = c => /^(\d)\1+$/.test(c) || "0123456789".includes(c) || "9876543210".includes(c);
// توحيد كتابة الأسماء: حذف التشكيل والتطويل، توحيد الألف والتاء المربوطة والياء، ودمج «عبد ال…»
const norm = s => String(s || "").normalize("NFKC").replace(/[\u064B-\u065F\u0670\u0640]/g, "")
  .replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
  .replace(/[^\u0621-\u064Aa-zA-Z0-9\s]/g, " ").replace(/(^|\s)عبد\s+/g, "$1عبد").replace(/\s+/g, " ").trim().toLowerCase();
// يطابق إن كتبت الاسم الأول ثم بقية الأسماء بالترتيب (على الأقل الاسم الأول واسم العائلة)
function nameMatch(typed, full) {
  const a = norm(typed).split(" ").filter(Boolean), b = norm(full).split(" ").filter(Boolean);
  if (a.length < 2 || !b.length || a[0] !== b[0] || a[a.length - 1] !== b[b.length - 1]) return false;
  let j = 1;
  for (let i = 1; i < a.length; i++) { while (j < b.length && b[j] !== a[i]) j++; if (j >= b.length) return false; j++; }
  return true;
}
const hash = (id, code) => crypto.createHash("sha256").update("itzan|" + id + "|" + code + "|" + SVC).digest("hex");
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const derivedPw = id => crypto.createHmac("sha256", SVC).update("teacher-pw|" + id).digest("hex");

async function getDoc(coll, id) {
  const r = await fetch(URL_ + "/rest/v1/docs?select=data&coll=eq." + coll + "&id=eq." + encodeURIComponent(id), { headers: H(), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("db-read");
  const a = await r.json();
  return a[0] ? a[0].data : null;
}
async function putDoc(coll, id, data) {
  const r = await fetch(URL_ + "/rest/v1/docs?on_conflict=coll,id", { method: "POST", headers: { ...H(), Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ coll, id, data, updated_at: new Date().toISOString() }) });
  if (!r.ok) throw new Error("db-write");
}
async function delDoc(coll, id) {
  await fetch(URL_ + "/rest/v1/docs?coll=eq." + coll + "&id=eq." + encodeURIComponent(id), { method: "DELETE", headers: H() });
}
async function teacherList() {
  const d = await getDoc("lists", "main");
  return ((d && d.teachers) || []).filter(t => t && t.id !== undefined && t.n);
}
async function lockState(key) {
  const d = await getDoc("tlock", key);
  if (!d) return { n: 0, until: 0 };
  if (d.until && d.until < Date.now()) return { n: 0, until: 0, day: d.day, dn: d.dn };
  return d;
}
async function fail(key, max) {
  const s = await lockState(key), now = Date.now(); s.n = (s.n || 0) + 1;
  if (!s.day || now - s.day > DAYMS) { s.day = now; s.dn = 0; }
  s.dn = (s.dn || 0) + 1;
  if (s.dn >= DAYFAIL) s.until = now + DAYMS;
  else if (s.n >= max) s.until = now + LOCKMS;
  await putDoc("tlock", key, s);
}
async function isCounselor(tok) {
  const c = await fetch(URL_ + "/rest/v1/rpc/is_counselor", { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: "{}" });
  return c.ok && (await c.json()) === true;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return J(res, 405, { error: "method" });
  if (!SVC) return J(res, 500, { error: "no-service-key" });
  const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const tok = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  try {
    // ----- عامة: هل فُعّل الدخول بالرمز؟ (بدون أسماء) -----
    if (b.action === "names" || b.action === "enabled") {
      const sh = await getDoc("tcodes", "shared");
      return J(res, 200, { enabled: !!(sh && sh.code) });
    }

    // ----- عامة: دخول معلمة -----
    if (b.action === "login") {
      const code = String(b.code || ""), nc = String(b.newcode || "");
      const ip = String((req.headers["x-forwarded-for"] || "").split(",")[0] || "ip").trim();
      const li = await lockState("ip:" + ip);
      if (li.until && li.until > Date.now()) return J(res, 429, { error: "locked" });
      if (!codeIn(code)) return J(res, 400, { error: "bad-code" });
      const all = await teacherList();
      const hits = all.filter(x => nameMatch(b.name, x.n));
      const t = hits.length === 1 ? hits[0] : null;
      if (!t) { await fail("ip:" + ip, IPFAIL); return J(res, 403, { error: hits.length > 1 ? "ambiguous" : "wrong" }); }
      const id = String(t.id);
      const lt = await lockState("t:" + id);
      if (lt.until && lt.until > Date.now()) return J(res, 429, { error: "locked" });
      const sh = await getDoc("tcodes", "shared");
      const mine = await getDoc("tcodes", id);
      if (!(mine && mine.h) && !(sh && sh.code)) return J(res, 403, { error: "wrong" });
      const ok = mine && mine.h ? same(mine.h, hash(id, code)) : same(sh.code, code);
      if (!ok) { await fail("t:" + id, MAXFAIL); await fail("ip:" + ip, IPFAIL); return J(res, 403, { error: "wrong" }); }
      // دخول بالرمز العام، أو برمز خاص قديم من ٤ أرقام: يجب اختيار رمز خاص جديد قبل الدخول
      const mustChange = !(mine && mine.h) || !(mine.len >= 6);
      if (mustChange) {
        if (!nc) return J(res, 200, { need: "newcode" });
        if (!codeOk(nc)) return J(res, 400, { error: "bad-newcode" });
        if (weakCode(nc) || nc === code || (sh && sh.code === nc)) return J(res, 400, { error: "weak-newcode" });
        await putDoc("tcodes", id, { h: hash(id, nc), len: 6, at: Date.now() });
      }
      await delDoc("tlock", "t:" + id);
      const email = "t" + id + DOM, pw = derivedPw(id);
      const u = await fetch(URL_ + "/auth/v1/admin/users", { method: "POST", headers: H(), body: JSON.stringify({ email, password: pw, email_confirm: true }) });
      if (!u.ok && u.status !== 422) {
        const x = await u.json().catch(() => ({}));
        if (!/already|registered|exists/i.test(JSON.stringify(x))) return J(res, 500, { error: "create-failed" });
      }
      const s = await fetch(URL_ + "/rest/v1/staff_emails?on_conflict=email", { method: "POST", headers: { ...H(), Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ email, role: "teacher" }) });
      if (!s.ok) return J(res, 500, { error: "staff-insert" });
      const g = await fetch(URL_ + "/auth/v1/token?grant_type=password", { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: pw }) });
      const sess = await g.json().catch(() => ({}));
      if (!g.ok || !sess.access_token) return J(res, 500, { error: "signin-failed" });
      return J(res, 200, { ok: true, session: sess, name: t.n, personal: true });
    }

    if (!tok) return J(res, 401, { error: "auth" });

    // ----- معلمة مسجّلة: تغيير رمزها -----
    if (b.action === "setcode") {
      if (!codeOk(b.code)) return J(res, 400, { error: "bad-code" });
      const me = await fetch(URL_ + "/auth/v1/user", { headers: { apikey: ANON, Authorization: "Bearer " + tok } });
      const em = me.ok ? String((await me.json()).email || "").toLowerCase() : "";
      const m = em.match(/^t(\d+)@teachers\.example\.com$/);
      if (!m) return J(res, 403, { error: "not-teacher" });
      if (weakCode(String(b.code))) return J(res, 400, { error: "weak-newcode" });
      await putDoc("tcodes", m[1], { h: hash(m[1], b.code), len: 6, at: Date.now() });
      return J(res, 200, { ok: true });
    }

    // ----- الموجهة فقط -----
    if (!(await isCounselor(tok))) return J(res, 403, { error: "not-counselor" });
    if (b.action === "status") {
      const sh = await getDoc("tcodes", "shared");
      const r = await fetch(URL_ + "/rest/v1/docs?select=id&coll=eq.tcodes", { headers: H() });
      const ids = r.ok ? (await r.json()).map(x => x.id).filter(x => x !== "shared") : [];
      return J(res, 200, { shared: (sh && sh.code) || "", personal: ids });
    }
    if (b.action === "setshared") {
      if (!codeOk(b.code)) return J(res, 400, { error: "bad-code" });
      if (weakCode(String(b.code))) return J(res, 400, { error: "weak-newcode" });
      await putDoc("tcodes", "shared", { code: String(b.code), at: Date.now() });
      return J(res, 200, { ok: true });
    }
    if (b.action === "resetone") {
      const id = String(b.id || "");
      if (!/^\d+$/.test(id)) return J(res, 400, { error: "bad-id" });
      await delDoc("tcodes", id); await delDoc("tlock", "t:" + id);
      return J(res, 200, { ok: true });
    }
    return J(res, 400, { error: "action" });
  } catch (e) {
    return J(res, 500, { error: "server" });
  }
};
