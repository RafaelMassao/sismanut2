import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/types";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
    persistSession: true,
    autoRefreshToken: true,
  },
});

// Converte matrícula em pseudo-email para o Supabase Auth
export const matriculaToEmail = (matricula: string) =>
  `${matricula.trim().toLowerCase()}@senai.local`;

// Senha interna padrão usada para contas autenticadas só por matrícula
export const MATRICULA_INTERNAL_PASSWORD = "senai-matricula-default-2026";
