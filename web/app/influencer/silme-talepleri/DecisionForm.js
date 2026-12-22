'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { decideDeletion } from '../portalActions';

function Btn({ value, children, danger }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name="decision" value={value} disabled={pending} className={danger ? 'del-btn danger' : 'del-btn'}
      onClick={(e) => {
        if (danger && !window.confirm('Bu kişinin kişisel verileri silinecek ve portal hesabı kapanacak. Geri alınamaz. Onaylıyor musun?')) e.preventDefault();
      }}>
      {pending ? 'İşleniyor…' : children}
    </button>
  );
}

export default function DecisionForm({ id }) {
  const [state, action] = useFormState(decideDeletion, null);
  if (state?.ok) return <p className="del-done">{state.approve ? 'Onaylandı, hesap silindi.' : 'Reddedildi; kişi notu portalda görür.'}</p>;
  return (
    <form action={action} className="del-form">
      <input type="hidden" name="id" value={id} />
      <input name="note" maxLength={1000} placeholder="Not (reddederken kişiye görünür, isteğe bağlı)" aria-label="Not" />
      <div className="del-actions">
        <Btn value="reject">Reddet</Btn>
        <Btn value="approve" danger>Onayla ve sil</Btn>
      </div>
      {state?.error && <p className="del-err" role="alert">{state.error}</p>}
    </form>
  );
}
