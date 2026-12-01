export type AppointmentStatus = 'Agendada' | 'Confirmada' | 'Concluída' | 'Cancelada';

export type AppointmentType =
  | 'Consulta Clínica'
  | 'Vacinação'
  | 'Retorno'
  | 'Exame Laboratorial'
  | 'Cirurgia / Procedimento';

export interface AuthUser {
  id: number;
  nome: string;
  email: string;
  cargo: string;
  data_criacao: string;
}

export interface AuthSessionResponse {
  token: string;
  user: AuthUser;
  expiresAt: string;
  ttlMinutes: number;
}

export interface Tutor {
  id: number;
  nome: string;
  cpf_mascarado: string;
  telefone: string;
  email: string;
  endereco: string;
  data_cadastro: string;
  pets_count?: number;
}

export interface Pet {
  id: number;
  tutor_id: number;
  tutor_nome?: string;
  tutor_telefone?: string;
  nome: string;
  especie: string;
  raca: string;
  sexo: 'Macho' | 'Fêmea';
  data_nascimento: string;
  peso: number;
  observacoes: string;
}

export interface Agendamento {
  id: number;
  tutor_id: number;
  pet_id: number;
  tutor_nome: string;
  tutor_telefone: string;
  pet_nome: string;
  pet_especie: string;
  pet_raca: string;
  data_consulta: string;
  horario: string;
  tipo_atendimento: AppointmentType;
  observacoes: string;
  status: AppointmentStatus;
}

export interface Atividade {
  id: number;
  usuario_nome: string;
  acao: string;
  entidade: string;
  detalhe: string;
  criado_em: string;
}

export interface DashboardSummary {
  stats: {
    totalTutores: number;
    totalPets: number;
    consultasAgendadas: number;
    consultasMesAtual: number;
  };
  proximasConsultas: Agendamento[];
  atividadesRecentes: Atividade[];
}
