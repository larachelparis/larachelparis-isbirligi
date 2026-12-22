import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import { isOwner, FORBIDDEN } from './lib/supabase/owner';
import { INFLUENCER_ONLY } from './lib/brand';

// Yalnız İşbirliği modunda açık kalan yollar (geri kalanı /influencer'a yönlenir).
const INFLUENCER_PATHS = ['/influencer', '/api/influencer-', '/api/trendyol/upload-image', '/login'];

export async function middleware(request) {
  // Telegram webhook'u oturum kontrolünden muaf — kendi secret-token doğrulaması var
  if (request.nextUrl.pathname === '/api/telegram-webhook') return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;

  if (!user && path !== '/login') {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }
  // Oturum yetmez: panel yalnız mağaza sahibine açık (aynı Supabase projesinde
  // influencer portalı gibi başka hesaplar olabilir). Sayfalar, API uçları ve
  // server action'lar bu tek kapıdan geçer.
  if (user && !(await isOwner(supabase))) {
    if (path.startsWith('/api/')) return NextResponse.json(FORBIDDEN, { status: 403 });
    return new NextResponse('Bu hesabın panele erişim yetkisi yok.', {
      status: 403, headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }
  if (user && path === '/login') {
    const url = request.nextUrl.clone();
    url.pathname = INFLUENCER_ONLY ? '/influencer' : '/';
    return NextResponse.redirect(url);
  }
  if (INFLUENCER_ONLY && user && !INFLUENCER_PATHS.some((p) => path.startsWith(p))) {
    if (path.startsWith('/api/')) return NextResponse.json({ error: 'Bu panelde yalnız İşbirliği bölümü açık' }, { status: 404 });
    const url = request.nextUrl.clone();
    url.pathname = '/influencer';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|woff2?|ttf)$).*)'],
};
