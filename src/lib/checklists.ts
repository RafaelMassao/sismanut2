// Definição dos checklists de manutenção autônoma por tipo de máquina.
// Origem: formulário oficial enviado pelo usuário.
import type { MachineType } from "@/lib/db/types";

export type ItemCategoria = "LUBRIFICAÇÃO" | "SEGURANÇA";

export interface ChecklistItem {
  id: string;                  // chave única (também usada no respostas_json)
  numero: number;
  pergunta: string;
  categoria: ItemCategoria;
}

export interface ChecklistObservacao {
  id: string;                  // chave única
  rotulo: string;
  categoria: ItemCategoria;    // a observação se aplica a esse grupo
}

export interface ChecklistDef {
  itens: ChecklistItem[];
  observacoes: ChecklistObservacao[];
}

export const CHECKLISTS: Record<MachineType, ChecklistDef> = {
  TM: {
    itens: [
      { id: "tm_lub_1", numero: 1, categoria: "LUBRIFICAÇÃO", pergunta: "Limpeza e lubrificação do barramento" },
      { id: "tm_lub_2", numero: 2, categoria: "LUBRIFICAÇÃO", pergunta: "Lubrificação do cabeçote móvel" },
      { id: "tm_lub_3", numero: 3, categoria: "LUBRIFICAÇÃO", pergunta: "Lubrificação do carro principal e transversal" },
      { id: "tm_lub_4", numero: 4, categoria: "LUBRIFICAÇÃO", pergunta: "Lubrificação do carro superior" },
      { id: "tm_lub_5", numero: 5, categoria: "LUBRIFICAÇÃO", pergunta: "Lubrificação da placa" },
      { id: "tm_lub_6", numero: 6, categoria: "LUBRIFICAÇÃO", pergunta: "Lubrificação do avental" },
      { id: "tm_seg_1", numero: 8, categoria: "SEGURANÇA", pergunta: "Teste dos botões de emergência" },
      { id: "tm_seg_2", numero: 9, categoria: "SEGURANÇA", pergunta: "Teste dos protetores" },
      { id: "tm_seg_3", numero: 10, categoria: "SEGURANÇA", pergunta: "Teste do freio" },
      { id: "tm_seg_4", numero: 11, categoria: "SEGURANÇA", pergunta: "Teste da porta do cabeçote fixo" },
    ],
    observacoes: [
      { id: "tm_obs_lub", categoria: "LUBRIFICAÇÃO", rotulo: "Observações sobre lubrificação (se não realizado, descreva o motivo. Ex: Falta de óleo lubrificante)" },
      { id: "tm_obs_seg", categoria: "SEGURANÇA",   rotulo: "Observações sobre segurança (se não conforme, descreva o motivo. Ex: Freio não está funcionando)" },
    ],
  },
  RC: {
    itens: [
      { id: "rc_lub_1", numero: 1, categoria: "LUBRIFICAÇÃO", pergunta: "Verificar nível do reservatório de óleo da lubrificação dos barramentos. Completar se necessário" },
      { id: "rc_lub_2", numero: 2, categoria: "LUBRIFICAÇÃO", pergunta: "Verificar nível do reservatório de óleo hidráulico. Completar se necessário" },
      { id: "rc_lub_3", numero: 3, categoria: "LUBRIFICAÇÃO", pergunta: "Verificar nível do reservatório de fluído de refrigeração. Completar se necessário" },
      { id: "rc_seg_1", numero: 5, categoria: "SEGURANÇA", pergunta: "Teste de movimentação dos eixos" },
      { id: "rc_seg_2", numero: 6, categoria: "SEGURANÇA", pergunta: "Inspeção visual do rebolo" },
      { id: "rc_seg_3", numero: 7, categoria: "SEGURANÇA", pergunta: "Teste dos botões de emergência" },
    ],
    observacoes: [
      { id: "rc_obs_lub", categoria: "LUBRIFICAÇÃO", rotulo: "Observações sobre lubrificação e movimentação (se não realizado, descreva o motivo)" },
      { id: "rc_obs_seg", categoria: "SEGURANÇA",   rotulo: "Observações sobre segurança (se não conforme, descreva o motivo. Ex: Botão de emergência não está funcionando)" },
    ],
  },
  ME: {
    itens: [
      { id: "me_lub_1", numero: 1, categoria: "LUBRIFICAÇÃO", pergunta: "Verificar fluído de resfriamento. Completar se necessário" },
      { id: "me_seg_1", numero: 3, categoria: "SEGURANÇA", pergunta: "Inspeção visual do rebolo" },
      { id: "me_seg_2", numero: 4, categoria: "SEGURANÇA", pergunta: "Ajuste da folga do apoio da peça em relação ao rebolo. Ajustar se necessário" },
      { id: "me_seg_3", numero: 5, categoria: "SEGURANÇA", pergunta: "Defletores de faísca íntegros" },
      { id: "me_seg_4", numero: 6, categoria: "SEGURANÇA", pergunta: "Teste dos botões de emergência" },
    ],
    observacoes: [
      { id: "me_obs_lub", categoria: "LUBRIFICAÇÃO", rotulo: "Observações sobre o fluído (se não realizado, descreva o motivo. Ex: Falta de reservatório)" },
      { id: "me_obs_seg", categoria: "SEGURANÇA",   rotulo: "Observações sobre segurança (se não conforme, descreva o motivo. Ex: Rebolo quebrado)" },
    ],
  },
};

// Valor possível para cada item respondido
export type RespostaItem = "OK" | "NOK";   // OK = Realizado / Conforme. NOK = Não realizado / Não conforme.

export interface RespostasPayload {
  itens: Record<string, RespostaItem>;
  observacoes: Record<string, string>;
}

import type { StatusResultado } from "@/lib/db/types";

/**
 * Regra de status (definida pelo usuário):
 *  - Qualquer item de SEGURANÇA "Não conforme" => "Não Liberada"
 *  - Qualquer item de LUBRIFICAÇÃO "Não realizado" => "Liberada com Pendência"
 *  - Tudo OK => "Liberada"
 */
export function calcularStatus(tipo: MachineType, respostas: Record<string, RespostaItem>): StatusResultado {
  const def = CHECKLISTS[tipo];
  let segNok = false;
  let lubNok = false;
  for (const item of def.itens) {
    const r = respostas[item.id];
    if (r === "NOK") {
      if (item.categoria === "SEGURANÇA") segNok = true;
      else if (item.categoria === "LUBRIFICAÇÃO") lubNok = true;
    }
  }
  if (segNok) return "Não Liberada";
  if (lubNok) return "Liberada com Pendência";
  return "Liberada";
}

export function labelResposta(categoria: ItemCategoria, valor: RespostaItem): string {
  if (categoria === "LUBRIFICAÇÃO") return valor === "OK" ? "Realizado" : "Não realizado";
  return valor === "OK" ? "Conforme" : "Não conforme";
}
