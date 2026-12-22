import { createClient } from '../../../lib/supabase/server';
import { isOwner, FORBIDDEN } from '../../../lib/supabase/owner';
import { computeScores, EMPTY_SCORE, LEVEL } from '../../influencer/scoring';
import { ageOf, cityOf, followersOf } from '../../influencer/basvurular/filters';
import { BRAND } from '../../../lib/brand';

// Proje başvuruları içinden "bu projeye en uygun 5 aday" kısa listesi.
// Modele ad, e-posta, telefon, adres GİTMEZ; adaylar yalnız başvuru numarasıyla tanınır.
// Sonuç öneridir: hiçbir başvurunun durumu değişmez, e-posta gitmez.

export const maxDuration = 120;
export const dynamic = 'force-dynamic';

const MODEL = 'claude-opus-5-5';
const MAX_CANDIDATES = 150;

const SYSTEM = `Sen ${BRAND.gen} (${BRAND.sector}) influencer seçim uzmanısın. Sana bir iş birliği projesinin isterleri ve bu projeye başvuran adayların anonim profilleri verilecek. Görevin projeye EN UYGUN 5 adayı seçip sıralamak.

Değerlendirme ölçütleri (önem sırasıyla):
1. Ürün uyumu: adayın cilt/saç tipi, ürünlerin hitap ettiği kitleyle örtüşüyor mu? Kendi cildinde/saçında deneyip inandırıcı anlatabilir mi?
2. Geçmiş performans: panel puanı (0-100; teslim oranı, hız, revizyonsuzluk), tamamlanan iş sayısı. Elit performans büyük artı; iptal geçmişi eksi.
3. Erişim kalitesi: takipçi sayısı tek başına ölçüt değil; etkileşim oranı ve min. takipçi şartına uyum birlikte değerlendirilir. Mikro hesap yüksek etkileşimle öne geçebilir.
4. Platform ve içerik türü uyumu: projenin istediği platform ve içerik türlerini üretiyor mu?
5. Başvuru notu ve önceki markalar: motivasyon, kategoriye yakınlık; rakip dermokozmetik markalarla yoğun çalışma nötr-hafif eksidir.

Kurallar:
- Yalnız verilen başvuru numaralarını kullan; olmayan aday uydurma. Aday 5'ten azsa hepsini sırala.
- Verilen bilgide olmayan özellik uydurma; eksik bilgiyi gerekçede "bilinmiyor" diye belirt.
- Gerekçeler kısa, somut, Türkçe ve cümle düzeninde (yalnız ilk harf büyük) olsun; her aday için 2-3 madde.
- fit: 0-100 arası uyum puanı.
- summary: seçimin genel mantığını anlatan 1-2 cümle.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['picks', 'summary'],
  properties: {
    summary: { type: 'string' },
    picks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['application_id', 'fit', 'reasons'],
        properties: {
          application_id: { type: 'integer' },
          fit: { type: 'integer' },
          reasons: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};

const clip = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, n) : null);
const listOf = (v) => (Array.isArray(v) ? v.filter(Boolean).join(', ') : clip(v, 200));

function candidateLine(a, sc) {
  const i = a.influencers || {};
  const parts = [
    `#${a.id}`,
    a.status === 'waitlist' ? 'yedekte' : null,
    `takipçi ${followersOf(i) || 'bilinmiyor'}`,
    i.ig_followers ? `IG ${i.ig_followers}` : null,
    i.tt_followers ? `TT ${i.tt_followers}` : null,
    i.yt_followers ? `YT ${i.yt_followers}` : null,
    i.engagement_rate != null ? `etkileşim %${i.engagement_rate}` : 'etkileşim bilinmiyor',
    `cilt: ${clip(i.skin_types, 120) || 'bilinmiyor'}`,
    i.hair_types ? `saç: ${clip(i.hair_types, 120)}` : null,
    cityOf(i) ? `şehir: ${cityOf(i)}` : null,
    ageOf(i.birthday) ? `yaş ${ageOf(i.birthday)}` : null,
    i.content_types ? `ürettiği içerik: ${listOf(i.content_types)}` : null,
    i.collab_model ? `model: ${clip(i.collab_model, 60)}` : null,
    i.experience != null ? `paylaşım hızı: ${i.experience} gün` : null,
    i.prev_brands ? `önceki markalar: ${clip(i.prev_brands, 160)}` : null,
    `seviye: ${LEVEL[sc.level]?.label || '1. Seviye'} (1-4)`,
    sc.score != null ? `puan ${sc.score}` : 'puan yok (yeni)',
    `tamamlanan ${sc.done}`,
    sc.cancelled ? `iptal ${sc.cancelled}` : null,
    sc.elite ? 'ELİT' : null,
    i.worked ? 'daha önce çalışıldı' : null,
    a.note ? `başvuru notu: "${clip(a.note, 240)}"` : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

function campaignText(c) {
  const products = (Array.isArray(c.products) ? c.products : []).map((p) => p?.title).filter(Boolean);
  return [
    `Başlık: ${c.title}`,
    c.summary && `Özet: ${clip(c.summary, 300)}`,
    `İş birliği: ${c.collab_type === 'paid' ? 'ücretli' : 'ürün karşılığı'}`,
    products.length && `Ürünler: ${products.join('; ')}`,
    c.platforms?.length && `Platformlar: ${c.platforms.join(', ')}`,
    c.content_types?.length && `İçerik türleri: ${c.content_types.join(', ')}`,
    c.min_followers && `Min. takipçi: ${c.min_followers}`,
    c.skin_types && `Hedef cilt tipi: ${c.skin_types}`,
    c.hair_types && `Hedef saç tipi: ${c.hair_types}`,
    c.cities && `Şehir: ${c.cities}`,
    c.quota && `Kota: ${c.quota} kişi`,
    c.brief && `Anlatılacaklar:\n${clip(c.brief, 1200)}`,
  ].filter(Boolean).join('\n');
}

export async function POST(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: 'Oturum yok' }, { status: 401 });
    if (!(await isOwner(supabase))) return Response.json(FORBIDDEN, { status: 403 });

    const { campaignId } = await req.json();
    const cid = Number(campaignId);
    if (!cid) return Response.json({ error: 'Proje seçilmedi.' }, { status: 400 });

    const { data: camp } = await supabase
      .from('campaigns')
      .select('id,tenant_id,title,summary,collab_type,products,platforms,content_types,min_followers,skin_types,hair_types,cities,quota,brief')
      .eq('id', cid).single();
    if (!camp) return Response.json({ error: 'Proje bulunamadı.' }, { status: 404 });

    // Puanlar için tüm başvuru geçmişi gerekir (kişinin diğer projelerdeki performansı).
    const { data: all } = await supabase
      .from('campaign_applications')
      .select('id,campaign_id,influencer_id,status,note,shipped_at,delivered_at,created_at,campaigns(delivery_days),influencers(id,ig_followers,tt_followers,yt_followers,engagement_rate,worked,skin_types,hair_types,city,birthday,content_types,collab_model,experience,prev_brands)');
    const ids = (all || []).map((a) => a.id);
    const { data: dels } = ids.length
      ? await supabase.from('application_deliverables').select('application_id,url,status,feedback,created_at').in('application_id', ids)
      : { data: [] };
    const scores = computeScores(all || [], dels || []);
    const sc = (a) => scores.get(a.influencer_id) || EMPTY_SCORE;

    const pool = (all || []).filter((a) => a.campaign_id === cid && ['applied', 'waitlist'].includes(a.status));
    if (!pool.length) return Response.json({ error: 'Bu projede karar bekleyen başvuru yok.' }, { status: 400 });
    // Çok başvuru varsa ön eleme: puan + etkileşim + takipçi karışımıyla en iyi 150'si modele gider.
    const pre = (a) => (sc(a).score ?? 50) + Math.min(20, (Number(a.influencers?.engagement_rate) || 0) * 3) + Math.min(15, Math.log10(followersOf(a.influencers) + 1) * 3);
    const cands = pool.length > MAX_CANDIDATES ? [...pool].sort((x, y) => pre(y) - pre(x)).slice(0, MAX_CANDIDATES) : pool;

    const userMsg = `PROJE:\n${campaignText(camp)}\n\nADAYLAR (${cands.length}${pool.length > cands.length ? `, toplam ${pool.length} başvurudan ön elemeyle` : ''}):\n${cands.map((a) => candidateLine(a, sc(a))).join('\n')}\n\nBu projeye en uygun 5 adayı seç ve sırala.`;

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'anthropic-beta': 'server-side-fallback-2026-07-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 16000,
        system: SYSTEM,
        fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
        messages: [{ role: 'user', content: userMsg }],
      }),
    });
    const d = await res.json();
    if (d.error) return Response.json({ error: d.error.message }, { status: 502 });
    if (d.stop_reason === 'refusal') return Response.json({ error: 'AI bu isteği yanıtlamadı, tekrar dene.' }, { status: 502 });
    let out = null;
    try { out = JSON.parse(d.content?.find((c) => c.type === 'text')?.text || ''); } catch { /* aşağıda */ }
    if (!out?.picks) return Response.json({ error: 'AI yanıtı okunamadı, tekrar dene.' }, { status: 502 });

    const valid = new Set(cands.map((a) => a.id));
    const seen = new Set();
    const picks = out.picks
      .filter((p) => valid.has(p.application_id) && !seen.has(p.application_id) && seen.add(p.application_id))
      .slice(0, 5)
      .map((p, idx) => ({
        application_id: p.application_id,
        rank: idx + 1,
        fit: Math.max(0, Math.min(100, Math.round(Number(p.fit) || 0))),
        reasons: (p.reasons || []).map((r) => String(r).slice(0, 220)).slice(0, 3),
      }));
    if (!picks.length) return Response.json({ error: 'AI geçerli aday döndürmedi, tekrar dene.' }, { status: 502 });

    const row = { tenant_id: camp.tenant_id, campaign_id: cid, picks, summary: String(out.summary || '').slice(0, 600), considered: cands.length, model: d.model || MODEL, created_by: user.id };
    const { error: insErr } = await supabase.from('campaign_ai_picks').insert(row);
    return Response.json({ ok: true, ...row, saved: !insErr, saveError: insErr ? 'Öneri kaydedilemedi (migration 0053 uygulanmamış olabilir); sayfa yenilenince kaybolur.' : null });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}
