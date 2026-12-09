// Checklists de manutenção autônoma diária definidos pela planilha do setor Usinagem II.
import type { MachineType, StatusResultado } from "@/lib/db/types";

export type ItemCategoria = "MANUTENÇÃO" | "SEGURANÇA" | "FERRAMENTAS";

export interface ChecklistItem {
  id: string;
  numero: number;
  pergunta: string;
  categoria: ItemCategoria;
}

export interface ChecklistObservacao {
  id: string;
  rotulo: string;
  categoria: ItemCategoria;
}

export interface ChecklistDef {
  itens: ChecklistItem[];
  observacoes: ChecklistObservacao[];
}

const observacoes = (prefixo: string): ChecklistObservacao[] => [
  {
    id: `${prefixo}_obs_manutencao`,
    categoria: "MANUTENÇÃO",
    rotulo: "Observações sobre manutenção diária",
  },
  { id: `${prefixo}_obs_seguranca`, categoria: "SEGURANÇA", rotulo: "Observações sobre segurança" },
  {
    id: `${prefixo}_obs_ferramentas`,
    categoria: "FERRAMENTAS",
    rotulo: "Observações sobre ferramentas de serviço",
  },
];

export const CHECKLISTS: Record<MachineType, ChecklistDef> = {
  FF: {
    itens: [
      { id: "ff_item_1", numero: 1, categoria: "MANUTENÇÃO", pergunta: "Lubrificar o cabeçote" },
      { id: "ff_item_2", numero: 2, categoria: "MANUTENÇÃO", pergunta: "Lubrificar Eixo-árvore" },
      {
        id: "ff_item_3",
        numero: 3,
        categoria: "MANUTENÇÃO",
        pergunta:
          "Verificar e completar se necessário o sistema centralizado de lubrificação até o nível indicado",
      },
      {
        id: "ff_item_4",
        numero: 4,
        categoria: "MANUTENÇÃO",
        pergunta: "Lubrificar as guias / barramentos (bombear 3X)",
      },
      {
        id: "ff_item_5",
        numero: 5,
        categoria: "MANUTENÇÃO",
        pergunta: "Limpar a mesa retirando o lubrificante",
      },
      {
        id: "ff_item_6",
        numero: 6,
        categoria: "MANUTENÇÃO",
        pergunta: "Verificar condensador da unidade de conservação (Drenar se necessário)",
      },
      {
        id: "ff_item_7",
        numero: 7,
        categoria: "SEGURANÇA",
        pergunta: "Testar o Botão de Emergência",
      },
      {
        id: "ff_item_8",
        numero: 8,
        categoria: "SEGURANÇA",
        pergunta: "Testar os protetores e porta de segurança",
      },
      {
        id: "ff_item_9",
        numero: 9,
        categoria: "SEGURANÇA",
        pergunta: "Testar os comandos e acionamentos da máquina",
      },
      {
        id: "ff_item_10",
        numero: 10,
        categoria: "SEGURANÇA",
        pergunta: "Testar a parada do eixo-árvore (freio)",
      },
      {
        id: "ff_item_11",
        numero: 11,
        categoria: "FERRAMENTAS",
        pergunta: "Conferir ferramentas de serviço",
      },
    ],
    observacoes: observacoes("ff"),
  },
  FU: {
    itens: [
      {
        id: "fu_item_1",
        numero: 1,
        categoria: "MANUTENÇÃO",
        pergunta: "Limpeza e Lubrificação de Barramento do eixo z",
      },
      {
        id: "fu_item_2",
        numero: 2,
        categoria: "MANUTENÇÃO",
        pergunta: "Limpeza e Lubrificação de Barramento do eixo y",
      },
      {
        id: "fu_item_3",
        numero: 3,
        categoria: "MANUTENÇÃO",
        pergunta: "Limpar a mesa e retirar o lubrificante",
      },
      {
        id: "fu_item_4",
        numero: 4,
        categoria: "MANUTENÇÃO",
        pergunta: "Verificar nível de óleo e completar se necessário",
      },
      {
        id: "fu_item_5",
        numero: 5,
        categoria: "SEGURANÇA",
        pergunta: "Testar o Botão de Emergência",
      },
      {
        id: "fu_item_6",
        numero: 6,
        categoria: "SEGURANÇA",
        pergunta: "Testar movimentos dos eixos x, y e z. Se estão livres (automático desacionado)",
      },
      {
        id: "fu_item_7",
        numero: 7,
        categoria: "SEGURANÇA",
        pergunta: "Testar movimentos dos eixos x, y e z. Se estão funcionando (automático ativado)",
      },
      {
        id: "fu_item_9",
        numero: 9,
        categoria: "SEGURANÇA",
        pergunta: "Testar os protetores e porta de segurança",
      },
      {
        id: "fu_item_10",
        numero: 10,
        categoria: "SEGURANÇA",
        pergunta: "Testar funções do painel de comando",
      },
      {
        id: "fu_item_11",
        numero: 11,
        categoria: "SEGURANÇA",
        pergunta: "Testar funções dos eixos X, Y e Z no painel digital",
      },
      {
        id: "fu_item_12",
        numero: 12,
        categoria: "FERRAMENTAS",
        pergunta: "Conferir ferramentas de serviço",
      },
    ],
    observacoes: observacoes("fu"),
  },
  FC: {
    itens: [
      {
        id: "fc_item_1",
        numero: 1,
        categoria: "MANUTENÇÃO",
        pergunta: "Limpar a mesa, morsa e a base retirando o lubrificante",
      },
      { id: "fc_item_2", numero: 2, categoria: "MANUTENÇÃO", pergunta: "Lubrificar o eixo árvore" },
      {
        id: "fc_item_3",
        numero: 3,
        categoria: "MANUTENÇÃO",
        pergunta: "Verificar e completar o óleo do sistema de levantamento e mecanismo da mesa",
      },
      {
        id: "fc_item_4",
        numero: 4,
        categoria: "MANUTENÇÃO",
        pergunta: "Lubrificar o rolamento do eixo árvore",
      },
      {
        id: "fc_item_5",
        numero: 5,
        categoria: "MANUTENÇÃO",
        pergunta: "Lubrificar superfície da coluna",
      },
      {
        id: "fc_item_6",
        numero: 6,
        categoria: "SEGURANÇA",
        pergunta: "Verificar mandril quanto à fixação e condições de operação",
      },
      {
        id: "fc_item_7",
        numero: 7,
        categoria: "SEGURANÇA",
        pergunta: "Testar botão de emergência",
      },
      {
        id: "fc_item_8",
        numero: 8,
        categoria: "SEGURANÇA",
        pergunta: "Testar comandos, partida/parada, mudança de velocidade e sentido de rotação",
      },
      { id: "fc_item_9", numero: 9, categoria: "SEGURANÇA", pergunta: "Testar os protetores" },
      {
        id: "fc_item_10",
        numero: 10,
        categoria: "FERRAMENTAS",
        pergunta: "Conferir ferramentas de serviço",
      },
    ],
    observacoes: observacoes("fc"),
  },
};

export type RespostaItem = "OK" | "NOK";

export interface RespostasPayload {
  itens: Record<string, RespostaItem>;
  observacoes: Record<string, string>;
}

/** Falha de segurança bloqueia a máquina; falha de manutenção ou ferramenta gera pendência. */
export function calcularStatus(
  tipo: MachineType,
  respostas: Record<string, RespostaItem>,
): StatusResultado {
  const def = CHECKLISTS[tipo];
  const falhaSeguranca = def.itens.some(
    (item) => item.categoria === "SEGURANÇA" && respostas[item.id] === "NOK",
  );
  if (falhaSeguranca) return "Não Liberada";
  const falhaManutencao = def.itens.some(
    (item) => item.categoria !== "SEGURANÇA" && respostas[item.id] === "NOK",
  );
  if (falhaManutencao) return "Liberada com Pendência";
  return "Liberada";
}

export function labelResposta(categoria: ItemCategoria, valor: RespostaItem): string {
  if (categoria === "MANUTENÇÃO") return valor === "OK" ? "Realizado" : "Não realizado";
  if (categoria === "FERRAMENTAS") return valor === "OK" ? "Completo" : "Incompleto";
  return valor === "OK" ? "Conforme" : "Não Conforme";
}
