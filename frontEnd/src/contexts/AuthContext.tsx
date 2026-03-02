"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE } from "@/lib/api";

type User = { id: string; nome: string; email: string; tipo: string; avatar?: string | null; isColaboradorPdv?: boolean } | null;

interface AuthCtx {
  user: User;
  loading: boolean;
  logout: () => Promise<void>;
  refetch: () => Promise<void>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  // Versão incremental: quando setUser direto é chamado, invalida qualquer fetchMe em voo
  const fetchVersion = useRef(0);

  async function fetchMe() {
    const version = ++fetchVersion.current;
    try {
      const res = await fetch(`${API_BASE}/auth/me`, { credentials: "include" });

      if (version !== fetchVersion.current) return; // invalidado por setUser direto

      if (res.ok) {
        const data = await res.json();
        setUser(data.usuario);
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
            setUser(data.usuario);
            setLoading(false);
            return;
          }
        }
      }

      setUser(null);
      setLoading(false);
    } catch {
      if (version !== fetchVersion.current) return;
      setUser(null);
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchMe();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function logout() {
    await fetch(`${API_BASE}/auth/logout`, {
      method: "POST",
      credentials: "include",
    }).catch(() => {});
    setUser(null);
    router.push("/");
  }

  // Chamado pelo login/cadastro: invalida fetchMe em voo e seta user diretamente
  function setUserDirect(u: User) {
    fetchVersion.current++;
    setUser(u);
    setLoading(false);
  }

  return (
    <AuthContext.Provider value={{ user, loading, logout, refetch: fetchMe, setUser: setUserDirect }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
