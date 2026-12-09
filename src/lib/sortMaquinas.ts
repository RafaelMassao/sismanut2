import type { Maquina, MachineType } from "@/lib/db/types";

const ORDEM_TIPO: Record<MachineType, number> = { FF: 0, FU: 1, FC: 2 };

export function sortMaquinas<T extends Pick<Maquina, "codigo" | "tipo">>(arr: T[]): T[] {
  const numero = (codigo: string) => {
    const match = codigo.match(/(\d+)/);
    return match ? Number.parseInt(match[1], 10) : Number.MAX_SAFE_INTEGER;
  };

  return [...arr].sort((a, b) => {
    const porTipo = ORDEM_TIPO[a.tipo] - ORDEM_TIPO[b.tipo];
    return (
      porTipo || numero(a.codigo) - numero(b.codigo) || a.codigo.localeCompare(b.codigo, "pt-BR")
    );
  });
}
