import Link from 'next/link';
import { redirect } from 'next/navigation';
import Shell from '../../components/Shell';
import { createClient } from '../../lib/supabase/server';
import { BRAND } from '../../lib/brand';

export const dynamic = 'force-dynamic';

export default async function Beklemede() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/giris');
  const { data: claim } = await supabase.rpc('portal_claim');
  const status = claim?.status;
  if (status === 'active') redirect('/');
  if (status === 'unregistered') redirect('/kayit');

  return (
    <Shell me={{ email: user.email }} nav={false}>
      {status === 'blocked' ? (
        <>
          <h1>Hesabın şu an kapalı</h1>
          <p className="lead">Bir yanlışlık olduğunu düşünüyorsan {BRAND.email} adresine yazabilirsin.</p>
        </>
      ) : (
        <>
          <h1>Kaydın alındı</h1>
          <p className="lead">Ekibimiz profilini inceliyor. Onaylandığında e-postayla haber vereceğiz; o zamana kadar bilgilerini güncelleyebilirsin.</p>
          <p><Link href="/profil" className="btn">Profilimi düzenle</Link></p>
        </>
      )}
    </Shell>
  );
}
