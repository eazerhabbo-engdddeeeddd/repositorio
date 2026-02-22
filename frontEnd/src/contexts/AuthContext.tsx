"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE } from "@/lib/api";

type User = { id: string; nome: string; email: string; tipo: string } | null;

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

  async function fetchMe() {
    try {
      const res = await fetch(`${API_BASE}/auth/me`, { credentials: "include" });

      if (res.ok) {
        const data = await res.json();
        setUser(data.usuario);
        return;
      }

      // 401: tenta refresh automático
      if (res.status === 401) {
        const refresh = await fetch(`${API_BASE}/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });

        if (refresh.ok) {
          const retry = await fetch(`${API_BASE}/auth/me`, { credentials: "include" });
          if (retry.ok) {
            const data = await retry.json();
            setUser(data.usuario);
            return;
          }
        }
      }

      setUser(null);
    } catch {
      setUser(null);
    } finally {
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

  return (
    <AuthContext.Provider value={{ user, loading, logout, refetch: fetchMe, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
