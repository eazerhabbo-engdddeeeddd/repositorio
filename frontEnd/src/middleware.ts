import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Middleware de proteção de rotas.
 * Nota: Edge Runtime não consegue verificar JWT.
 * A validação real acontece no /auth/me dentro dos layouts.
 * Este middleware apenas redireciona se os cookies estiverem ausentes.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const hasAccess = request.cookies.has('cp_access');
  const hasRefresh = request.cookies.has('cp_refresh');
  const authenticated = hasAccess || hasRefresh;

  const isProtected = pathname.startsWith('/atleta') || pathname.startsWith('/admin');
  const isAuthPage = pathname === '/login' || pathname === '/cadastro';

  if (isProtected && !authenticated) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (isAuthPage && hasAccess) {
    return NextResponse.redirect(new URL('/', request.url));
  }
}

export const config = {
  matcher: ['/atleta/:path*', '/admin/:path*', '/login', '/cadastro'],
};
