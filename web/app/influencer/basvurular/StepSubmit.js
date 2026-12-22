'use client';
import { useFormStatus } from 'react-dom';

// Aşama şeridindeki tıklanabilir adım: gönderilirken soluklaşır, bulunulan adım tıklanmaz.
export default function StepSubmit({ children, current, title, style }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={current || pending} title={title}
      style={{
        all: 'unset', boxSizing: 'border-box', display: 'block', width: '100%', textAlign: 'center',
        cursor: current ? 'default' : pending ? 'progress' : 'pointer', opacity: pending ? 0.5 : 1,
        borderRadius: 8, padding: '2px 0', ...style,
      }}
      onMouseEnter={(e) => { if (!current) e.currentTarget.style.background = '#f5f5f4'; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}>
      {children}
    </button>
  );
}
