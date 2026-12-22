'use client';

import { useFormState, useFormStatus } from 'react-dom';

function Submit({ label, variant }) {
  const { pending } = useFormStatus();
  return (
    <button className={`btn ${variant || ''}`} disabled={pending}>
      {pending ? 'Gönderiliyor…' : label}
    </button>
  );
}

// Server action çalıştıran form: hata ve başarı mesajını altında gösterir.
export default function ActionForm({ action, label, okText, variant, hideOnOk, children }) {
  const [state, formAction] = useFormState(action, null);
  if (state?.ok && hideOnOk) return <p className="msg ok">{okText || 'Kaydedildi.'}</p>;
  return (
    <form action={formAction} className="form">
      {children}
      {state?.error && <p className="msg err" role="alert">{state.error}</p>}
      {state?.ok && <p className="msg ok" role="status">{okText || 'Kaydedildi.'}</p>}
      <Submit label={label} variant={variant} />
    </form>
  );
}
