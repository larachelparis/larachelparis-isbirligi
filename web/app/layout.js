import { Instrument_Sans } from 'next/font/google';
import './globals.css';
import { createClient } from '../lib/supabase/server';
import LogoutButton from './LogoutButton';
import BrandLogo from './BrandLogo';
import NavIcon from './NavIcon';
import NavLink from './NavLink';
import { BRAND, INFLUENCER_ONLY } from '../lib/brand';

// La Rachel: larachelparis.com ile aynı yazı tipi.
const brandFont = Instrument_Sans({ subsets: ['latin', 'latin-ext'], display: 'swap', variable: '--font-brand' });

export const metadata = INFLUENCER_ONLY
  ? { title: `${BRAND.name} iş birliği yönetimi`, description: 'İçerik üreticisi iş birliği yönetim paneli', robots: { index: false, follow: false }, icons: { icon: BRAND.favicon } }
  : { title: 'Dijital Pazarlama Asistanı', description: 'Çok kanallı dijital pazarlama karar motoru' };

const NEW_SINCE = {
  '/strateji': '2026-06-30', '/medya': '2026-07-01', '/ekip': '2026-06-30',
  '/newsletter': '2026-06-30', '/fiyat-analiz': '2026-07-02', '/sorular': '2026-07-02',
  '/hero-urunler': '2026-07-05', '/seo-checklist': '2026-07-07', '/hepsiburada': '2026-07-09',
  '/hepsiburada/satis': '2026-07-09', '/hepsiburada/komisyon': '2026-07-09', '/hepsiburada/reklam': '2026-07-09',
  '/hepsiburada/yorumlar': '2026-07-09', '/icerik-sagligi': '2026-07-09', '/fiyatlandirma': '2026-07-09',
  '/hepsiburada/buybox': '2026-07-09', '/hepsiburada/urunler': '2026-07-09',
  '/trendyol-genel': '2026-07-09', '/analytics': '2026-07-21', '/funnel': '2026-07-30',
  '/pozisyon': '2026-08-20',
  '/coklu-alim': '2026-07-30', '/saatlik': '2026-08-02', '/setler': '2026-08-02',
  '/sosyal/video-analiz': '2026-08-04', '/urun-sayfalari': '2026-08-05', '/cohort': '2026-08-06',
  '/musteriler/otomasyon': '2026-11-23',
};
const yeni = (href) => { const d = NEW_SINCE[href]; return d && (Date.now() - new Date(d).getTime()) < 10 * 86400000; };
const Yeni = ({ href }) => (yeni(href) ? <span className="nav-new">Yeni</span> : null);

export default async function RootLayout({ children }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let firmName = '';
  if (user && INFLUENCER_ONLY) firmName = BRAND.name;
  else if (user) {
    const { data } = await supabase.from('integration_settings').select('value').eq('key', 'FIRM_NAME').maybeSingle();
    firmName = data?.value || '';
  }

  return (
    <html lang="tr" data-brand={BRAND.key} className={BRAND.key === 'larachel' ? brandFont.variable : undefined}>
      <body>
        {user ? (
          <div className="layout">
            <aside className="sidebar">
              <div className="brand" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                <BrandLogo name={firmName} maxHeight={104} />
                <span style={{ fontSize: 11, fontWeight: 500, color: '#a8a29e', letterSpacing: 0.3 }}>{INFLUENCER_ONLY ? 'İş birliği yönetimi' : 'Dijital Pazarlama Asistanı'}</span>
              </div>
              {INFLUENCER_ONLY ? (
              <nav className="nav">
                <NavLink href="/influencer"><NavIcon name="users" />İşbirliği / Influencer</NavLink>
              </nav>
              ) : (
              <nav className="nav">
                <NavLink href="/asistan" className="asistan-btn"><NavIcon name="sparkles" />Asistan<span className="ai-badge">AI</span></NavLink>

                <p className="navgrp g-genel">Genel</p>
                <NavLink href="/"><NavIcon name="home" />Genel Bakış</NavLink>
                <NavLink href="/fiyatlandirma"><NavIcon name="tag" />Fiyatlandırma<Yeni href="/fiyatlandirma" /></NavLink>
                <NavLink href="/strateji"><NavIcon name="calendar" />Stratejik Plan<Yeni href="/strateji" /></NavLink>
                <NavLink href="/medya"><NavIcon name="video" />Medya Takip<Yeni href="/medya" /></NavLink>
                <NavLink href="/ekip"><NavIcon name="users" />Ekip<Yeni href="/ekip" /></NavLink>
                <NavLink href="/reklamlar"><NavIcon name="megaphone" />Reklamlar</NavLink>
                <NavLink href="/hero-urunler"><NavIcon name="star" />Hero Ürünler<Yeni href="/hero-urunler" /></NavLink>
                <NavLink href="/setler"><NavIcon name="package" />Set / Bundle Fırsatları<Yeni href="/setler" /></NavLink>
                <NavLink href="/saatlik"><NavIcon name="linechart" />Saatlik Satış Haritası<Yeni href="/saatlik" /></NavLink>
                <NavLink href="/cohort"><NavIcon name="trend" />Cohort Analizi<Yeni href="/cohort" /></NavLink>
                <NavLink href="/pazarlama"><NavIcon name="activity" />Pazarlama Etkisi</NavLink>
                <NavLink href="/funnel"><NavIcon name="funnel" />Dönüşüm Hunisi<Yeni href="/funnel" /></NavLink>
                <NavLink href="/coklu-alim"><NavIcon name="package" />Çoklu Alım<Yeni href="/coklu-alim" /></NavLink>
                <NavLink href="/sosyal"><NavIcon name="share" />Sosyal medya</NavLink>
                <NavLink href="/sosyal/video-analiz"><NavIcon name="video" />Video analizi<Yeni href="/sosyal/video-analiz" /></NavLink>
                <NavLink href="/influencer"><NavIcon name="users" />İşbirliği / Influencer</NavLink>
                <NavLink href="/baglantilar"><NavIcon name="link" />Bağlantılar</NavLink>
                <NavLink href="/ayarlar"><NavIcon name="settings" />Ayarlar</NavLink>

                <p className="navgrp g-web">Web sitesi</p>
                <NavLink href="/shopify"><NavIcon name="bag" />Shopify</NavLink>
                <NavLink href="/seo"><NavIcon name="search" />SEO denetimi</NavLink>
                <NavLink href="/seo-checklist"><NavIcon name="target" />SEO Checklist<Yeni href="/seo-checklist" /></NavLink>
                <NavLink href="/pozisyon"><NavIcon name="trend" />Pozisyon Takibi<Yeni href="/pozisyon" /></NavLink>
                <NavLink href="/analytics"><NavIcon name="activity" />Google Analytics<Yeni href="/analytics" /></NavLink>
                <NavLink href="/web"><NavIcon name="bar" />Web analitiği</NavLink>
                <NavLink href="/urun-sayfalari"><NavIcon name="file" />Ürün Sayfaları<Yeni href="/urun-sayfalari" /></NavLink>
                <NavLink href="/kanallar"><NavIcon name="pie" />Kanal geliri</NavLink>
                <NavLink href="/merchant"><NavIcon name="tag" />Merchant Center</NavLink>
                <NavLink href="/blog"><NavIcon name="file" />Blog tavsiyeleri</NavLink>
                <NavLink href="/icerik"><NavIcon name="edit" />İçerik Fırsatları</NavLink>
                <NavLink href="/musteriler"><NavIcon name="users" />Müşteri yönetimi</NavLink>
                <NavLink href="/musteriler/otomasyon"><NavIcon name="mail" />Otomatik hatırlatma<Yeni href="/musteriler/otomasyon" /></NavLink>
                <NavLink href="/yorumlar"><NavIcon name="message" />Müşteri yorumları</NavLink>
                <NavLink href="/newsletter"><NavIcon name="mail" />Newsletter<Yeni href="/newsletter" /></NavLink>

                <p className="navgrp g-trendyol">Trendyol</p>
                <NavLink href="/trendyol-genel"><NavIcon name="home" />Trendyol Genel Bakış<Yeni href="/trendyol-genel" /></NavLink>
                <NavLink href="/urunler"><NavIcon name="package" />Ürünler</NavLink>
                <NavLink href="/kelime"><NavIcon name="hash" />Kelime Fırsatları</NavLink>
                <NavLink href="/trendyol-firsat"><NavIcon name="trend" />Trendyol Fırsat Analizi</NavLink>
                <NavLink href="/fiyat-analiz"><NavIcon name="linechart" />Fiyat–Satış Analizi<Yeni href="/fiyat-analiz" /></NavLink>
                <NavLink href="/buybox"><NavIcon name="award" />Buybox / Reseller</NavLink>
                <NavLink href="/favori-rapor"><NavIcon name="eye" />Favori Görüntülenme Raporu</NavLink>
                <NavLink href="/kampanya-indirim"><NavIcon name="percent" />Kampanya & İndirim</NavLink>
                <NavLink href="/yorum-analizi"><NavIcon name="star" />Ürün Yorumları</NavLink>
                <NavLink href="/oneriler"><NavIcon name="type" />Başlık Önerileri</NavLink>
                <NavLink href="/icerik-sagligi"><NavIcon name="file" />Ürün İçerik Sağlığı<Yeni href="/icerik-sagligi" /></NavLink>
                <NavLink href="/komisyon"><NavIcon name="dollar" />Komisyon Denetimi</NavLink>
                <NavLink href="/sorular"><NavIcon name="help" />Müşteri Soruları<Yeni href="/sorular" /></NavLink>
                <NavLink href="/trendyol-reklam"><NavIcon name="target" />Reklam Tavsiyeleri</NavLink>

                <p className="navgrp g-hepsiburada">Hepsiburada</p>
                <NavLink href="/hepsiburada"><NavIcon name="bag" />HB Genel Bakış<Yeni href="/hepsiburada" /></NavLink>
                <NavLink href="/hepsiburada/urunler"><NavIcon name="package" />HB Ürünler<Yeni href="/hepsiburada/urunler" /></NavLink>
                <NavLink href="/hepsiburada/satis"><NavIcon name="linechart" />HB Satış Analizi<Yeni href="/hepsiburada/satis" /></NavLink>
                <NavLink href="/hepsiburada/komisyon"><NavIcon name="dollar" />HB Komisyon<Yeni href="/hepsiburada/komisyon" /></NavLink>
                <NavLink href="/hepsiburada/buybox"><NavIcon name="award" />HB Buybox / Reseller<Yeni href="/hepsiburada/buybox" /></NavLink>
                <NavLink href="/hepsiburada/yorumlar"><NavIcon name="star" />HB Ürün Yorumları<Yeni href="/hepsiburada/yorumlar" /></NavLink>
                <NavLink href="/hepsiburada/reklam"><NavIcon name="target" />HB Reklam Tavsiyeleri<Yeni href="/hepsiburada/reklam" /></NavLink>
              </nav>
              )}
              <LogoutButton email={user.email} />
            </aside>
            <main className="main">{children}</main>
          </div>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
