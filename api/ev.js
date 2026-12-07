// وظيفة Vercel: صفحة استبانة التقييم /e/<اسم> مع اسم البرنامج أو الفعالية في معاينة الرابط
// (واتساب وتويتر وغيرها لا تشغّل جافاسكربت، فنضع الاسم في وسوم الصفحة قبل إرسالها).
const vm = require("vm");
const URL_ = process.env.SUPABASE_URL || "https://dhvcrpidxpoyftxfltca.supabase.co";
const SVC = process.env.SUPABASE_SERVICE_KEY;

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function evalsFrom(base) {
  const src = await (await fetch(base + "/evals.js")).text();
  const box = { window: {} };
  vm.runInNewContext(src, box, { timeout: 500 });
  return box.window.ITZAN_EVALS;
}
async function listFromDb() {
  if (!SVC) return null;
  try {
    const r = await fetch(URL_ + "/rest/v1/docs?select=data&coll=eq.config&id=eq.evals", { headers: { apikey: SVC, Authorization: "Bearer " + SVC } });
    if (!r.ok) return null;
    const rows = await r.json();
    return rows && rows[0] && rows[0].data && rows[0].data.list && rows[0].data.list.length ? rows[0].data.list : null;
  } catch (e) { return null; }
}

module.exports = async (req, res) => {
  const proto = req.headers["x-forwarded-proto"] || "https", host = req.headers["x-forwarded-host"] || req.headers.host;
  const base = proto + "://" + host;
  const slug = String((req.query && req.query.s) || "").toLowerCase().replace(/[^a-z0-9-]/g, "");
  let html;
  try { html = await (await fetch(base + "/e.html")).text(); }
  catch (e) { res.statusCode = 302; res.setHeader("Location", "/e.html?s=" + slug); return res.end(); }
  try {
    const EV = await evalsFrom(base);
    const dbl = await listFromDb();
    const list = EV.list(dbl ? { list: dbl } : null);
    const it = list.filter(x => x.s === slug)[0];
    const Q = it ? (EV.Q[it.ty] || EV.Q.prog) : null;
    const title = it ? it.n : "استبانة تقييم";
    const desc = it ? Q.title + " — مدارس الذكر الأهلية · توجيه الطالبات. " + (Q.txt && !Q.txt.opt ? "سجّلي حضورك وشاركينا رأيكِ." : "شاركينا رأيكِ (بدون اسم).") : "مدارس الذكر الأهلية · توجيه الطالبات";
    const url = base + "/e/" + slug, img = base + ((Q && Q.logo) || "/thikr-logo.png");
    const tags =
      '<title>' + esc(title) + ' — ' + esc(it ? Q.title : "توجيه الطالبات") + '</title>\n' +
      '<meta name="description" content="' + esc(desc) + '">\n' +
      '<meta property="og:type" content="website">\n' +
      '<meta property="og:site_name" content="مدارس الذكر الأهلية — توجيه الطالبات">\n' +
      '<meta property="og:title" content="' + esc(title) + '">\n' +
      '<meta property="og:description" content="' + esc(desc) + '">\n' +
      '<meta property="og:url" content="' + esc(url) + '">\n' +
      '<meta property="og:image" content="' + esc(img) + '">\n' +
      '<meta property="og:locale" content="ar_SA">\n' +
      '<meta name="twitter:card" content="summary">\n' +
      '<meta name="twitter:title" content="' + esc(title) + '">\n' +
      '<meta name="twitter:description" content="' + esc(desc) + '">\n';
    html = html.replace(/<title>[^<]*<\/title>\n?/, tags);
    if (Q && Q.logo) html = html.replace('<img src="/thikr-logo.png" alt="شعار مدارس الذكر الأهلية" class="logo">', '<img src="' + Q.logo + '" alt="شعار مدارس الذكر الأهلية" class="logo" style="width:130px">');
  } catch (e) { /* نرسل الصفحة كما هي */ }
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=120, stale-while-revalidate=600");
  res.end(html);
};
