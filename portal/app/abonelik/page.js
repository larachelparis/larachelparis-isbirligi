import { redirect } from 'next/navigation';
import { createClient } from '../../lib/supabase/server';
import { BRAND } from '../../lib/brand';

export const dynamic = 'force-dynamic';
export const metadata = { title: `E-posta tercihi · ${BRAND.name} iş birliği`, robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// E-postalardaki "Bu e-postaları almak istemiyorum" bağlantısının sayfası. Giriş gerektirmez.
// Bağlantıya tıklamak tek başına bir şey değiştirmez (posta tarayıcıları bağlantıları önden açar);
// kişi düğmeye basınca portal_unsubscribe çalışır.
async function unsubscribe(formData) {
  'use server';
  const token = String(formData.get('t') || '');
  let ok = false;
  if (UUID.test(token)) {
    const { data } = await createClient().rpc('portal_unsubscribe', { p_token: token });
    ok = data === true;
  }
  redirect(ok ? '/abonelik?durum=tamam' : '/abonelik?durum=hata');
}

export default function Abonelik({ searchParams }) {
  const token = String(searchParams?.t || '');
  const durum = searchParams?.durum;
  const valid = UUID.test(token);

  return (
    <>
      <header className="top">
        <span className="brand">
          <img src={BRAND.logo} alt={BRAND.name} width={BRAND.logoW} height={BRAND.logoH} />
          <span className="motto">iş birliği</span>
        </span>
      </header>
      <main className="wrap">
        {durum === 'tamam' ? (
          <>
            <h1>E-posta listesinden çıkarıldın</h1>
            <p className="lead">Bundan sonra sana proje duyurusu göndermeyeceğiz. Fikrini değiştirirsen {BRAND.email} adresine yazman yeterli.</p>
          </>
        ) : durum === 'hata' || !valid ? (
          <>
            <h1>Bağlantı geçersiz</h1>
            <p className="lead">Bu bağlantı tanınmadı. Duyuru e-postalarını almak istemiyorsan {BRAND.email} adresine yazabilirsin; listeden biz çıkarırız.</p>
          </>
        ) : (
          <>
            <h1>Duyuru e-postalarını almak istemiyor musun?</h1>
            <p className="lead">Onaylarsan {BRAND.name} iş birliği proje duyuruları bu adrese gönderilmez. Portal hesabın ve mevcut başvuruların etkilenmez.</p>
            <form action={unsubscribe}>
              <input type="hidden" name="t" value={token} />
              <button className="btn">Bu e-postaları almak istemiyorum</button>
            </form>
          </>
        )}
      </main>
    </>
  );
}
