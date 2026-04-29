"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE } from "@/lib/api";

type User = {
  id: string;
  nome: string;
  email: string;
  tipo: string;
  avatar?: string | null;
  isColaboradorPdv?: boolean;
  // Campos adicionais retornados por /auth/me — usados em fluxos que precisam
  // do perfil completo (ex: inscrição). Mantemos opcionais para compatibilidade
  // com caches antigos no sessionStorage.
  cpf?: string | null;
  dataNascimento?: string | null;
  telefone?: string | null;
  sexo?: string | null;
  cidade?: string | null;
  estado?: string | null;
} | null;

interface AuthCtx {
  user: User;
  loading: boolean;
  logout: () => Promise<void>;
  refetch: () => Promise<void>;
  setUser: (user: User) => void;
}

const AUTH_CACHE_KEY = "cp_auth_user";
const AUTH_CACHE_TTL = 5 * 60 * 1000; // 5 minutos

function lerCacheUsuario(): User {
  try {
    const raw = sessionStorage.getItem(AUTH_CACHE_KEY);
    if (!raw) return null;
    const { user, expiresAt } = JSON.parse(raw);
    if (Date.now() > expiresAt) {
      sessionStorage.removeItem(AUTH_CACHE_KEY);
      return null;
    }
    return user;
  } catch {
    return null;
  }
}

function salvarCacheUsuario(user: User) {
  try {
    if (!user) {
      sessionStorage.removeItem(AUTH_CACHE_KEY);
      return;
    }
    sessionStorage.setItem(AUTH_CACHE_KEY, JSON.stringify({
      user,
      expiresAt: Date.now() + AUTH_CACHE_TTL,
    }));
  } catch { }
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Estado inicial deve ser idêntico no servidor e no cliente para evitar hydration mismatch.
  // sessionStorage só existe no browser — lemos ele no useEffect (client-only).
  const [user, setUserState] = useState<User>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  // Versão incremental: quando setUser direto é chamado, invalida qualquer fetchMe em voo
  const fetchVersion = useRef(0);

  async function fetchMe() {
    const version = ++fetchVersion.current;
    try {
      const res = await fetch(`${API_BASE}/auth/me`, { credentials: "include" });

      if (version !== fetchVersion.current) return;

      if (res.ok) {
        const data = await res.json();
        setUserState(data.usuario);
        salvarCacheUsuario(data.usuario);
        setLoading(false);
        return;
      }

      // 401: tenta refresh automático
      if (res.status === 401) {
        const refresh = await fetch(`${API_BASE}/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });

        if (version !== fetchVersion.current) return;

        if (refresh.ok) {
          const retry = await fetch(`${API_BASE}/auth/me`, { credentials: "include" });

          if (version !== fetchVersion.current) return;

          if (retry.ok) {
            const data = await retry.json();
            setUserState(data.usuario);
            salvarCacheUsuario(data.usuario);
            setLoading(false);
            return;
          }
        }
      }

      setUserState(null);
      salvarCacheUsuario(null);
      setLoading(false);
    } catch {
      if (version !== fetchVersion.current) return;
      setUserState(null);
      setLoading(false);
    }
  }

  useEffect(() => {
    // Aplicar cache do sessionStorage no cliente (não existe no servidor).
    // Isso elimina o flash de loading sem causar hydration mismatch.
    const cached = lerCacheUsuario();
    if (cached) {
      setUserState(cached);
      setLoading(false);
      // Revalidar silenciosamente em background para garantir sessão ainda válida
      fetchMe();
    } else {
      // Sem cache: fetch normal bloqueante
      fetchMe();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function logout() {
    await fetch(`${API_BASE}/auth/logout`, {
      method: "POST",
      credentials: "include",
    }).catch(() => { });
    salvarCacheUsuario(null);
    setUserState(null);
    router.push("/");
  }

  // Chamado pelo login/cadastro: invalida fetchMe em voo e seta user diretamente
  function setUserDirect(u: User) {
    fetchVersion.current++;
    setUserState(u);
    salvarCacheUsuario(u);
    setLoading(false);
  }

  const value = useMemo(() => ({
    user,
    loading,
    logout,
    refetch: fetchMe,
    setUser: setUserDirect,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [user, loading]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
