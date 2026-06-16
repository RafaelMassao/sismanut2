import type { Maquina } from "@/lib/db/types";

// Ordena máquinas mantendo TM (Torno Mecânico) sempre nas primeiras linhas,
// ordenadas pelo número (TM01, TM02, ... TM16). Demais tipos vêm depois,
// ordenados por código alfanumérico.
export function sortMaquinas<T extends Pick<Maquina, "codigo" | "tipo">>(arr: T[]): T[] {
  const num = (codigo: string) => {
    const m = codigo.match(/(\d+)/);
    return m ? parseInt(m[1], 10) : Number.MAX_SAFE_INTEGER;
  };
  return [...arr].sort((a, b) => {
    const aTm = a.tipo === "TM";
    const bTm = b.tipo === "TM";
    if (aTm && !bTm) return -1;
    if (!aTm && bTm) return 1;
    if (aTm && bTm) return num(a.codigo) - num(b.codigo);
    return a.codigo.localeCompare(b.codigo, "pt-BR", { numeric: true });
  });
}
