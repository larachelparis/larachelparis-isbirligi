'use client';

export default function PrintButton() {
  return (
    <button onClick={() => window.print()} title="Raporu yazdır / PDF olarak kaydet"
      style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid #e7e5e4', background: '#fff',
        color: '#1c1917', fontSize: 13, fontWeight: 500, cursor: 'pointer', whiteSpace: 'nowrap' }}>
      🖨 Yazdır
    </button>
  );
}
