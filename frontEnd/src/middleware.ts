// Middleware desativado em produção cross-site:
// Os cookies HttpOnly ficam no domínio do backend (railway.app) e não são
// visíveis aqui no Edge Runtime do frontend (vercel.app).
// A proteção de rotas é feita pelos layouts via /auth/me.
export function middleware() {}
export const config = { matcher: [] };
