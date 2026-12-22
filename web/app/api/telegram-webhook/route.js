import { createClient } from '@supabase/supabase-js';
import { tgSend, notifyTaskAssigned } from '../../../lib/telegram';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

// Telegram webhook — ekip botu çift yönlü: "Yusuf'a görev ekle: ..." → panele görev.
// Güvenlik: setWebhook'ta verilen secret_token her istekte header ile doğrulanır;
// görev ekleme yalnızca team_members'ta kayıtlı chat_id'lere açıktır.

const norm = (s) => {
  s = (s || '').toLocaleLowerCase('tr');
  for (const [a, b] of [['ç', 'c'], ['ğ', 'g'], ['ı', 'i'], ['ö', 'o'], ['ş', 's'], ['ü', 'u']]) s = s.split(a).join(b);
  return s.replace(/[^a-z]/g, '');
};
const esc = (s) => (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const isChatId = (v) => /^-?\d+$/.test((v || '').trim());

const HELP = `Görev eklemek için şöyle yazabilirsin:
• <i>"Yusuf'a görev ekle: PDRN ürün videosu"</i>
• <i>"Bana görev ekle: yarın kampanya fiyatlarını kontrol et"</i>
• <i>"Görev ekle: depo stok sayımı"</i> (sorumsuz — herkese görünür)

Diğer her şey için panel: saticipanel.com`;

const PARSER = (teamNames, sender) => `Sen bir görev komutu ayrıştırıcısısın. Türkçe Telegram mesajını incele: kullanıcı iş/görev eklemek mi istiyor?

Ekip üyeleri: ${teamNames}
Mesajı yazan: ${sender}

SADECE şu JSON'u döndür (başka hiçbir şey yazma):
{"is_task": true/false, "title": "kısa görev başlığı", "detail": "varsa ek açıklama, yoksa null", "assignees": ["isim"], "severity": "info|warning|critical"}

KURALLAR:
- "X'e görev ekle/ata: Y" → assignees=["X"], title=Y. Birden çok kişi olabilir.
- "bana görev ekle" → assignees=["${sender}"].
- Kişi belirtilmemişse assignees=[] (boş bırak, tahmin etme).
- title'ı sen kısalt/derle; emir kipiyle net yaz. Aciliyet ifadesi varsa (acil, bugün, hemen) severity=critical; önemli/bu hafta → warning; yoksa info.
- Mesaj görev ekleme talebi DEĞİLSE (selamlaşma, soru, sohbet) is_task=false.`;

export async function POST(req) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || req.headers.get('x-telegram-bot-api-secret-token') !== secret) {
    return Response.json({ ok: false }, { status: 401 });
  }
  try {
    const update = await req.json();
    const msg = update?.message;
    const text = (msg?.text || '').trim();
    const chat = msg?.chat;
    if (!msg || !text || chat?.type !== 'private') return Response.json({ ok: true });

    const chatId = String(chat.id);
    const profile = `${msg.from?.first_name || ''} ${msg.from?.last_name || ''}`.trim();
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const { data: team } = await supabase.from('team_members').select('id,name,role,active,telegram_chat_id').eq('active', true);

    let member = (team || []).find((m) => String(m.telegram_chat_id || '').trim() === chatId);

    // tanınmayan kişi: profil adı / yazdığı isimle, geçerli chat_id'si olmayan üyeye otomatik bağla
    if (!member) {
      const cand = (team || []).filter((m) => !isChatId(m.telegram_chat_id));
      const tShort = norm(text.replace(/^\/start\s*/, ''));
      member = cand.find((m) => {
        const mk = norm(m.name), fk = norm((m.name || '').split(' ')[0]);
        return (mk && (mk === norm(profile) || norm(profile).includes(mk) || mk.includes(norm(profile)) && norm(profile))) ||
               (tShort && tShort.length <= 20 && (tShort === mk || tShort === fk));
      });
      if (member) {
        await supabase.from('team_members').update({ telegram_chat_id: chatId }).eq('id', member.id);
        await tgSend(chatId, `✅ <b>Bağlantı kuruldu ${esc((member.name || '').split(' ')[0])}!</b>\nHer sabah 08:30'da güncel işlerin buraya gelecek.\n\n${HELP}`);
        return Response.json({ ok: true });
      }
      await tgSend(chatId, 'Seni tanıyamadım. Panele ekip üyesi olarak eklenmen gerekiyor — yöneticine haber ver, sonra bana adını yaz.');
      return Response.json({ ok: true });
    }

    if (text.startsWith('/start')) {
      await tgSend(chatId, `Merhaba ${esc((member.name || '').split(' ')[0])}! 👋\n\n${HELP}`);
      return Response.json({ ok: true });
    }

    // Claude ile komutu ayrıştır
    const teamNames = (team || []).map((m) => m.name).join(', ');
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 300, system: PARSER(teamNames, member.name), messages: [{ role: 'user', content: text.slice(0, 800) }] }),
    });
    const d = await res.json();
    let intent = null;
    try { intent = JSON.parse((d.content?.[0]?.text || '').match(/\{[\s\S]*\}/)?.[0] || 'null'); } catch {}

    if (!intent?.is_task || !(intent.title || '').trim()) {
      await tgSend(chatId, `Bunu görev olarak anlayamadım.\n\n${HELP}`);
      return Response.json({ ok: true });
    }

    // isimleri id'ye çevir
    const ids = [];
    const matched = [];
    for (const a of (intent.assignees || [])) {
      const key = norm(a);
      const m = (team || []).find((t) => norm(t.name) === key || norm((t.name || '').split(' ')[0]) === key || norm(t.name).startsWith(key));
      if (m && !ids.includes(m.id)) { ids.push(m.id); matched.push(m.name); }
    }

    const { data: t } = await supabase.from('tenants').select('id').limit(1).single();
    const sev = ['info', 'warning', 'critical'].includes(intent.severity) ? intent.severity : 'info';
    const detail = [(intent.detail || '').trim() || null, `Telegram'dan ekleyen: ${member.name}`].filter(Boolean).join(' — ');
    const { error } = await supabase.from('action_items').insert({
      tenant_id: t?.id, title: intent.title.trim().slice(0, 200),
      detail, section: 'Telegram', severity: sev,
      status: 'Yapılacak', done: false, manual: true,
      assignee_ids: ids.length ? ids : null,
    });
    if (error) {
      await tgSend(chatId, `⚠ Görev eklenemedi: ${esc(error.message)}`);
      return Response.json({ ok: true });
    }

    // sorumlulara bildirim (ekleyenin kendisi hariç)
    const notifyIds = ids.filter((i) => i !== member.id);
    if (notifyIds.length) await notifyTaskAssigned({ supabase, memberIds: notifyIds, title: intent.title, section: 'Telegram', severity: sev, detail: (intent.detail || '').trim() || `Ekleyen: ${member.name}`, isNew: true });

    await tgSend(chatId, `✅ <b>Görev eklendi</b>\n<b>${esc(intent.title)}</b>${matched.length ? `\nSorumlu: ${esc(matched.join(', '))} (bildirim gitti)` : '\nSorumlu atanmadı — herkese görünür'}\n👉 saticipanel.com`);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ ok: true, error: String(e.message || e) });
  }
}
