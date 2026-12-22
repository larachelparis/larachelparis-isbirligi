import Link from 'next/link';
import Shell from '../../components/Shell';
import ActionForm from '../../components/ActionForm';
import ProfileFields from '../../components/ProfileFields';
import { saveProfile } from '../actions';
import { requireMember } from '../../lib/portal';

export const dynamic = 'force-dynamic';

export default async function Profil() {
  const { me, status } = await requireMember({ allowPending: true });
  return (
    <Shell me={me} nav={status === 'active'} title="Profilim">
      <h1>Profilim</h1>
      <p className="lead">Giriş e-postan: {me?.email}. Bilgilerini güncel tutarsan başvuruların daha hızlı değerlendirilir.</p>
      <div className="card">
        <ActionForm action={saveProfile} label="Kaydet" okText="Profilin güncellendi.">
          <ProfileFields me={me || {}} />
        </ActionForm>
      </div>
      <p className="muted small" style={{ marginTop: 18 }}>
        Hesabını kapatmak mı istiyorsun? <Link href="/hesap-sil" style={{ color: 'var(--err)' }}>Hesap silme talebi oluştur</Link>
      </p>
    </Shell>
  );
}
