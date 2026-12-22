const esc = (s) => (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const isChatId = (v) => /^-?\d+$/.test((v || '').trim());

const SEV_TR = { critical: '🔴 Kritik', warning: '🟠 Önemli', info: '' };

export async function tgSend(chatId, text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    return r.ok;
  } catch { return false; }
}
const send = tgSend;

// Yeni görev eklendiğinde / mevcut göreve yeni sorumlu atandığında o kişilere Telegram bildirimi.
// Sessiz çalışır: token yoksa, chat_id geçersizse veya gönderim hata verirse görev akışını BOZMAZ.
export async function notifyTaskAssigned({ supabase, memberIds, title, section, severity, detail, isNew = true }) {
  const ids = (memberIds || []).map(Number).filter(Number.isFinite);
  if (!ids.length || !process.env.TELEGRAM_BOT_TOKEN) return 0;
  const { data: team } = await supabase.from('team_members')
    .select('id,name,telegram_chat_id,active').in('id', ids).eq('active', true);
  let sent = 0;
  for (const m of (team || [])) {
    if (!isChatId(m.telegram_chat_id)) continue;
    const sev = SEV_TR[severity] || '';
    const L = [
      `${isNew ? '🆕 <b>Yeni görev</b>' : '📌 <b>Sana görev atandı</b>'}${sev ? ' · ' + sev : ''}`,
      `<b>${esc(title)}</b>${section ? ` <i>· ${esc(section)}</i>` : ''}`,
    ];
    if (detail) L.push(esc(detail.slice(0, 300)));
    L.push('\n👉 saticipanel.com');
    if (await send(m.telegram_chat_id, L.join('\n'))) sent += 1;
  }
  return sent;
}
