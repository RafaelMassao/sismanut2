// Tipos do banco de dados do Sistema de Manutenção SENAI.
export type Funcao =
  | "Aprendizagem"
  | "Técnico"
  | "FIC"
  | "Docente"
  | "Instrutor"
  | "Manutenção Predial"
  | "Gestão"
  | "Admin"
  | "TV";

export type MachineType = "FF" | "FU" | "FC";
export type StatusResultado = "Liberada" | "Liberada com Pendência" | "Não Liberada";
export type StatusCorretiva = "Em Aberto" | "Finalizada";
export type Turno = "Manhã" | "Tarde" | "Noite" | "Integral";

export interface Profile {
  id: string;
  ni_matricula: string;
  nome_completo: string;
  funcao: Funcao;
  created_at: string;
}

export interface Maquina {
  id: string;
  codigo: string;
  tipo: MachineType;
  descricao: string | null;
  NI?: string | number | null;
}

export interface ManutencaoAutonoma {
  id: string;
  usuario_id: string;
  maquina_id: string;
  turno: Turno;
  data_hora: string;
  status_resultado: StatusResultado;
  respostas_json: Record<string, unknown>;
  observacoes: string | null;
}

export interface AlertaCorretivo {
  id: string;
  usuario_abertura_id: string;
  maquina_id: string;
  numero_chamado: string | null;
  descricao_problema: string | null;
  status: StatusCorretiva;
  data_abertura: string;
  data_finalizacao: string | null;
  usuario_fechamento_id: string | null;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Partial<Profile> & {
          id: string;
          ni_matricula: string;
          nome_completo: string;
          funcao: Funcao;
        };
        Update: Partial<Profile>;
      };
      maquinas: {
        Row: Maquina;
        Insert: Partial<Maquina> & { codigo: string; tipo: MachineType };
        Update: Partial<Maquina>;
      };
      manutencoes_autonomas: {
        Row: ManutencaoAutonoma;
        Insert: Omit<ManutencaoAutonoma, "id" | "data_hora"> & { id?: string; data_hora?: string };
        Update: Partial<ManutencaoAutonoma>;
      };
      alertas_corretivos: {
        Row: AlertaCorretivo;
        Insert: Omit<
          AlertaCorretivo,
          "id" | "data_abertura" | "data_finalizacao" | "usuario_fechamento_id"
        > & {
          id?: string;
          data_abertura?: string;
          data_finalizacao?: string | null;
          usuario_fechamento_id?: string | null;
        };
        Update: Partial<AlertaCorretivo>;
      };
    };
  };
}
