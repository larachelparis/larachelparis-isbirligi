// Kanal logoları — marka renkleriyle, inline SVG (dış istek yok).
export const CH = {
  web: { ad: 'Web Sitesi', alt: 'mineaderm.com', c: '#95BF47', bg: '#f3f9ea' },
  trendyol: { ad: 'Trendyol', alt: 'Pazaryeri', c: '#F27A1A', bg: '#fff5eb' },
  hb: { ad: 'Hepsiburada', alt: 'Pazaryeri', c: '#FF6000', bg: '#fff3ec' },
};

export function ChannelLogo({ ch, size = 20 }) {
  const s = size;
  if (ch === 'web') { // Shopify çantası
    return (
      <svg width={s} height={s} viewBox="0 0 24 24" aria-label="Shopify">
        <rect width="24" height="24" rx="6" fill="#95BF47" />
        <path d="M15.6 7.4c-.1-.1-.2-.1-.3-.1l-1 .1c-.3-.9-.9-1.7-1.8-1.7h-.2c-.3-.4-.7-.6-1.1-.6-1.6 0-2.4 2-2.6 3l-1.1.3c-.4.1-.4.1-.4.5L6.4 17.6l6.2 1.2 3.4-.8-.4-10.6zM11.7 6.5c-.5.2-1 .4-1.5.5.3-1.1.8-1.7 1.3-1.9.1.4.2.9.2 1.4zm-.6-2c.1 0 .2 0 .3.1-.6.3-1.2 1-1.5 2.5l-1.2.4c.3-1.1 1.1-3 2.4-3zm.5 4.9s-.5-.3-1.1-.3c-.9 0-1 .6-1 .7 0 .8 2.1.9 2.1 2.7 0 1-.6 1.7-1.5 1.7-1.1 0-1.6-.7-1.6-.7l.3-1s.6.5 1.1.5c.3 0 .4-.2.4-.4 0-.9-1.7-.9-1.7-2.6 0-1.2.9-2.4 2.6-2.4.6 0 .9.2.9.2l-.5 1.6zm1.2-2.7c0-.5-.1-1-.2-1.4.5.1.8.6 1 1.3l-.8.1z" fill="#fff" />
      </svg>
    );
  }
  if (ch === 'trendyol') {
    return (
      <svg width={s} height={s} viewBox="0 0 24 24" aria-label="Trendyol">
        <rect width="24" height="24" rx="6" fill="#F27A1A" />
        <path d="M12 5.4l6.2 3.1c.5.2.5.9 0 1.1l-1.4.6v3.9c0 .4-.2.7-.6.9l-3.9 1.9c-.2.1-.5.1-.7 0l-3.9-1.9c-.4-.2-.6-.5-.6-.9v-3.9l-1.3-.6c-.5-.2-.5-.9 0-1.1L12 5.4z" fill="#fff" />
      </svg>
    );
  }
  return ( // hepsiburada
    <svg width={s} height={s} viewBox="0 0 24 24" aria-label="Hepsiburada">
      <rect width="24" height="24" rx="6" fill="#FF6000" />
      <path d="M7.6 6.2h2.2v4.4h4.4V6.2h2.2v11.6h-2.2v-5H9.8v5H7.6V6.2z" fill="#fff" />
    </svg>
  );
}
