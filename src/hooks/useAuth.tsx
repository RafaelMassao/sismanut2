import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "@/lib/db/types";

interface AuthCtx {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | undefined>(undefined);

const PROFILE_CACHE_KEY = "senai:last-profile";

const readCachedProfile = (uid?: string): Profile | null => {
  if (typeof window === "undefined") return null;
  try {
    const cached = window.localStorage.getItem(PROFILE_CACHE_KEY);
    if (!cached) return null;
    const parsed = JSON.parse(cached) as Profile;
    return !uid || parsed.id === uid ? parsed : null;
  } catch {
    return null;
  }
};

const writeCachedProfile = (profile: Profile) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profile));
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(() => readCachedProfile());
  const [loading, setLoading] = useState(true);
  const intentionalSignOutRef = useRef(false);

  const loadProfile = async (uid: string) => {
    try {
      // Timeout pra não travar a UI se a rede (ex: Wi-Fi da escola) estiver
      // bloqueando/lentando o Supabase. Sem isso o app fica em "Carregando..."
      // pra sempre na TV/Raspberry.
      const timeout = new Promise<{ data: null }>((resolve) =>
        setTimeout(() => resolve({ data: null }), 10_000),
      );
      const query = supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
      const { data } = (await Promise.race([query, timeout])) as { data: Profile | null };
      if (data) {
        setProfile(data);
        writeCachedProfile(data);
      }
    } catch {
      // mantém profile anterior; próximo refresh tenta de novo
    }
  };

  const clearAuthState = () => {
    setSession(null);
    setUser(null);
    setProfile(null);
  };

  const applySession = (s: Session | null) => {
    setSession(s);
    setUser(s?.user ?? null);
    if (s?.user) {
      const cached = readCachedProfile(s.user.id);
      if (cached) setProfile(cached);
      // dispara em background — não bloqueia o loading inicial
      void loadProfile(s.user.id);
    } else {
      setProfile(null);
    }
  };

  const refreshSessionIfNeeded = async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const currentSession = data.session;
      if (!currentSession) return null;

      const expiresAtMs = (currentSession.expires_at ?? 0) * 1000;
      const shouldRefresh = !expiresAtMs || expiresAtMs - Date.now() < 15 * 60 * 1000;
      if (!shouldRefresh) return currentSession;

      const { data: refreshed } = await supabase.auth.refreshSession();
      return refreshed.session ?? currentSession;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // Só limpa a sessão em SIGNED_OUT explícito. Eventos como
      // TOKEN_REFRESHED podem chegar transitoriamente com sessão nula
      // e não devem deslogar o usuário (causa o "logout sozinho" na TV).
      if (event === "SIGNED_OUT") {
        if (intentionalSignOutRef.current) {
          clearAuthState();
          return;
        }

        setTimeout(async () => {
          const recovered = await refreshSessionIfNeeded();
          if (recovered) applySession(recovered);
          else clearAuthState();
        }, 0);
        return;
      }
      if (s) {
        setSession(s);
        setUser(s.user ?? null);
        if (s.user) setTimeout(() => loadProfile(s.user.id), 0);
      }
    });

    // Garantia: loading=false em no máx 8s, mesmo se getSession travar
    const failsafe = setTimeout(() => setLoading(false), 8000);
    refreshSessionIfNeeded()
      .then((s) => applySession(s))
      .finally(() => {
        clearTimeout(failsafe);
        setLoading(false);
      });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const keepSessionFresh = () => {
      refreshSessionIfNeeded().then((s) => {
        if (s) applySession(s);
      });
    };

    supabase.auth.startAutoRefresh();
    keepSessionFresh();

    const interval = window.setInterval(keepSessionFresh, 5 * 60 * 1000);
    const onResume = () => keepSessionFresh();
    const onVisibility = () => {
      if (document.visibilityState === "visible") keepSessionFresh();
    };

    window.addEventListener("focus", onResume);
    window.addEventListener("online", onResume);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onResume);
      window.removeEventListener("online", onResume);
      document.removeEventListener("visibilitychange", onVisibility);
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  const signOut = async () => {
    intentionalSignOutRef.current = true;
    await supabase.auth.signOut();
    clearAuthState();
    window.setTimeout(() => {
      intentionalSignOutRef.current = false;
    }, 1000);
  };

  const refreshProfile = async () => {
    if (user) await loadProfile(user.id);
  };

  return (
    <Ctx.Provider value={{ user, session, profile, loading, signOut, refreshProfile }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return v;
};
