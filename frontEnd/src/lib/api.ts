export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

/**
 * Fetch wrapper autenticado com credentials: include.
 * Tenta refresh automático em caso de 401, redirecionando para /login se falhar.
 */
export async function apiFetch(path: string, options?: RequestInit): Promise<Response> {
  const isFormData = options?.body instanceof FormData;

  const headers: Record<string, string> = {};
  if (!isFormData && options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options?.headers) {
    Object.assign(headers, options.headers);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (res.status === 401) {
    // Tenta refresh uma única vez
    const refresh = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });

    if (!refresh.ok) {
      // Sessão expirada ou comprometida — redireciona para login
      window.location.href = '/login';
      throw new Error('SESSION_EXPIRED');
    }

    // Repete request original com o novo cookie
    return fetch(`${API_BASE}${path}`, {
      ...options,
      credentials: 'include',
      headers,
    });
  }

  return res;
}
