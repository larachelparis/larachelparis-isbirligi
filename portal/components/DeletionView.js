import ActionForm from './ActionForm';
import Icon from './Icon';
import { requestDeletion, cancelDeletion } from '../app/actions';

const fmt = (d) => (d ? new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }).format(new Date(d)) : '');

// Hesap silme talebi sayfasının gövdesi. req = portal_my_deletion() (yoksa null), active = süren iş birliği sayısı.
export default function DeletionView({ req, active = 0 }) {
  const pending = req?.status === 'pending';
  return (
    <>
      <h1>Hesabımı sil</h1>
      <p className="lead">Talebini ekibimiz inceler ve en geç 30 gün içinde sonuçlandırır. Sonuç bu sayfada görünür.</p>

      {pending ? (
        <section className="panel-card del-status" aria-live="polite">
          <span className="del-ico"><Icon name="hourglass" /></span>
          <div>
            <h2>Silme talebin alındı</h2>
            <p className="muted">{fmt(req.requested_at)} tarihinde gönderdin. Ekip onayladığında hesabın kapatılır ve bir daha giriş yapamazsın.</p>
            {req.reason && <p className="muted small">Nedenin: {req.reason}</p>}
            <ActionForm action={cancelDeletion} label="Talebimi geri çek" variant="ghost" okText="Talebin geri çekildi." hideOnOk />
          </div>
        </section>
      ) : (
        <>
          {req?.status === 'rejected' && (
            <div className="msg err" role="status" style={{ marginBottom: 18 }}>
              {fmt(req.decided_at)} tarihli talebin şu an sonuçlandırılamadı.{req.admin_note ? ` Ekibin notu: ${req.admin_note}` : ''} İstersen yeniden talep oluşturabilirsin.
            </div>
          )}

          <section className="panel-card">
            <p className="eyebrow dark">Silindiğinde</p>
            <ul className="del-list">
              <li><Icon name="close" size={16} /> Adın, e-postan, telefonun, adresin, doğum tarihin ve sosyal medya hesapların silinir.</li>
              <li><Icon name="close" size={16} /> Portal giriş hesabın kapatılır; tekrar katılmak istersen sıfırdan kayıt olursun.</li>
              <li><Icon name="file" size={16} /> Tamamlanan iş birliklerinin ödeme ve fatura kayıtları yasal saklama yükümlülüğü nedeniyle adın olmadan saklanır.</li>
              <li><Icon name="megaphone" size={16} /> Yayımlanmış içeriklerinin kullanımı, iş birliğinde verdiğin izin koşullarına bağlı kalır.</li>
            </ul>
            {active > 0 && (
              <p className="msg err" style={{ marginTop: 14 }}>
                Süren {active} iş birliğin var (ürün yolda ya da içerik bekleniyor). Önce bunları tamamlaman ya da ekiple konuşman iyi olur.
              </p>
            )}
          </section>

          <section className="panel-card">
            <ActionForm action={requestDeletion} label="Silme talebi gönder" okText="Talebin alındı. Ekip inceledikten sonra hesabın kapatılacak.">
              <label className="field">
                <span>Neden ayrılıyorsun? (isteğe bağlı)</span>
                <textarea name="reason" rows={3} maxLength={1000} placeholder="Geri bildirimin bize yardımcı olur" />
              </label>
              <label className="check">
                <input type="checkbox" name="confirm" value="1" required />
                <span>Hesabımın ve kişisel bilgilerimin silineceğini, bu işlemin geri alınamayacağını anladım.</span>
              </label>
            </ActionForm>
          </section>
        </>
      )}
    </>
  );
}
