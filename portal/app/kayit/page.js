import Link from 'next/link';
import { redirect } from 'next/navigation';
import Shell from '../../components/Shell';
import ActionForm from '../../components/ActionForm';
import ProfileFields from '../../components/ProfileFields';
import { register } from '../actions';
import { createClient } from '../../lib/supabase/server';

export const dynamic = 'force-dynamic';

// E-postası listemizde olmayan kişi için kayıt formu. Kayıt "onay bekliyor" olarak düşer.
export default async function Kayit() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/giris');
  const { data: claim } = await supabase.rpc('portal_claim');
  if (claim?.status && claim.status !== 'unregistered') redirect('/');

  return (
    <Shell me={{ email: user.email }} nav={false}>
      <h1>Aramıza katıl</h1>
      <p className="lead">
        {user.email} adresiyle kayıtlı bir profil bulamadık. Formu doldur; ekibimiz inceleyip onayladığında projeleri görebilirsin.
      </p>
      <div className="card">
        <ActionForm action={register} label="Kaydı gönder">
          <ProfileFields />
          <label className="field">
            <span>Kısa açıklama</span>
            <textarea name="message" rows={4} maxLength={2000}
              placeholder="Ne tür içerikler üretiyorsun, içeriklerin markamızla örtüşüyor mu, hangi hesaplarda paylaşmayı düşünüyorsun?" />
          </label>
          <label className="check">
            <input type="checkbox" name="kvkk" required />
            <span><Link href="/aydinlatma" target="_blank">Aydınlatma metnini</Link> okudum, bilgilerimin iş birliği başvurularını değerlendirmek için işlenmesini kabul ediyorum.</span>
          </label>
        </ActionForm>
      </div>
    </Shell>
  );
}
