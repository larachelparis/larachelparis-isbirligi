"""İnfluencerların Instagram istatistiklerini (takipçi, ort. beğeni/izlenme, etkileşim oranı) Apify ile çeker.
NOT: Apify aylık kotası dolu olduğunda çalışmaz ('Monthly usage hard limit'). Kota yenilenince/yükseltilince çalışır.
Kullanım: python sync_influencer_stats.py"""
import os, re, sys, json, urllib.request
from datetime import datetime, timezone
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Değerler önce ortam değişkenlerinden (GitHub Actions secrets), yoksa repo kökündeki .env'den okunur.
_ENV_PATH = os.path.join(ROOT, ".env")
ENV = open(_ENV_PATH, encoding="utf-8").read() if os.path.exists(_ENV_PATH) else ""
def env(k):
    if os.environ.get(k): return os.environ[k].strip()
    m = re.search(rf'^{k}=([^\r\n]+)', ENV, re.M); return m.group(1).strip() if m else None
SB_URL, SB_KEY = env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY")
TENANT = env("TENANT_ID")
APIFY = env("APIFY_TOKEN")
_missing = [k for k, v in {"SUPABASE_URL": SB_URL, "SUPABASE_SERVICE_ROLE_KEY": SB_KEY, "TENANT_ID": TENANT, "APIFY_TOKEN": APIFY}.items() if not v]
if _missing: sys.exit("Eksik ayar: " + ", ".join(_missing))

def sb(method, path, body=None, ret=False):
    h = {"apikey": SB_KEY, "Authorization": f"Bearer {SB_KEY}", "Content-Type": "application/json"}
    if not ret: h["Prefer"] = "return=minimal"
    req = urllib.request.Request(SB_URL + "/rest/v1" + path, data=(json.dumps(body).encode() if body is not None else None), method=method, headers=h)
    d = urllib.request.urlopen(req, timeout=60).read()
    return json.loads(d) if (ret and d) else None
def apify_ig(usernames):
    inp = {"usernames": usernames}
    req = urllib.request.Request(f"https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items?token={APIFY}",
                                 data=json.dumps(inp).encode(), headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=290) as r: return json.load(r)
def avg(xs):
    xs = [x for x in xs if x is not None]; return int(sum(xs) / len(xs)) if xs else None
def dl(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as r: return r.read(), r.headers.get("Content-Type", "image/jpeg")
    except Exception: return None, None
def storage_put(path, data, ct):
    req = urllib.request.Request(f"{SB_URL}/storage/v1/object/influencer-pics/{path}", data=data, method="POST",
        headers={"apikey": SB_KEY, "Authorization": f"Bearer {SB_KEY}", "Content-Type": ct, "x-upsert": "true"})
    urllib.request.urlopen(req, timeout=30)
    return f"{SB_URL}/storage/v1/object/public/influencer-pics/{path}"

# --only-missing: yalnız istatistiği HİÇ çekilmemiş (yeni eklenen) influencerlar — Apify kredisi yakmasın.
ONLY_MISSING = "--only-missing" in sys.argv
_f = "&stats_updated_at=is.null" if ONLY_MISSING else ""
infs = sb("GET", f"/influencers?tenant_id=eq.{TENANT}&select=id,ig_handle&ig_handle=not.is.null{_f}", ret=True) or []
if ONLY_MISSING: print("Mod: yalnız istatistiği hiç çekilmemiş influencerlar.")
infs = [x for x in infs if x.get("ig_handle") and re.match(r"^[A-Za-z0-9._]+$", x["ig_handle"])]
by_handle = {x["ig_handle"].lower(): x["id"] for x in infs}
handles = list({x["ig_handle"] for x in infs})
print(f"{len(handles)} IG handle istatistiği çekilecek...")
NOW = datetime.now(timezone.utc).isoformat()
done = 0
for i in range(0, len(handles), 20):
    batch = handles[i:i + 20]
    try:
        items = apify_ig(batch)
    except urllib.error.HTTPError as e:
        print("Apify hata:", e.code, e.read().decode()[:120]); break
    for u in items:
        un = (u.get("username") or "").lower(); pid = by_handle.get(un)
        if not pid: continue
        posts = u.get("latestPosts") or u.get("posts") or []
        likes = avg([p.get("likesCount") for p in posts])
        views = avg([p.get("videoViewCount") or p.get("videoPlayCount") for p in posts])
        foll = u.get("followersCount")
        er = round(likes / foll * 100, 2) if (likes and foll) else None
        # ÖNEMLİ: Apify bir alanı döndürmediğinde (gizli hesap/tarama başarısız) mevcut değeri
        # NULL ile EZME — elle girilmiş takipçi sayıları böyle kaybolmuştu. Yalnız dolu alanları yaz.
        body = {"stats_updated_at": NOW}
        if foll is not None: body["ig_followers"] = foll
        if likes is not None: body["ig_avg_likes"] = likes
        if views is not None: body["ig_avg_views"] = views
        if er is not None: body["engagement_rate"] = er
        if u.get("fullName"): body["ig_name"] = u.get("fullName")
        src = u.get("profilePicUrlHD") or u.get("profilePicUrl")
        if src:
            data, ct = dl(src)
            if data:
                try: body["ig_profile_pic"] = storage_put(f"{re.sub(r'[^a-z0-9._-]', '', un)}.jpg", data, ct or "image/jpeg")
                except Exception as e: print("  pic hata", un, str(e)[:50])
        sb("PATCH", f"/influencers?id=eq.{pid}", body)
        done += 1
print(f"TAMAM: {done} influencer IG istatistiği güncellendi.")
