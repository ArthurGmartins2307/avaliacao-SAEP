import type {
  Agendamento,
  AppointmentStatus,
  AppointmentType,
  AuthSessionResponse,
  AuthUser,
  DashboardSummary,
  Pet,
  Tutor,
} from '../types/clinic';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let sessionExpiryHandler: ((message: string) => void) | null = null;

export function setSessionExpiryHandler(handler: ((message: string) => void) | null): void {
  sessionExpiryHandler = handler;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = payload.error || 'Ocorreu um erro ao processar sua solicitação.';
    if (response.status === 401 && token && sessionExpiryHandler) {
      sessionExpiryHandler(message);
    }
    throw new ApiError(message, response.status, payload.code);
  }

  return payload as T;
}

export interface AuthStatusResponse {
  needsInitialSetup: boolean;
  unclaimedStaff: Array<{ id: number; nome: string; email: string; cargo: string }>;
  encryptionKeyConfigured: boolean;
}

export const apiClient = {
  getAuthStatus: () => request<AuthStatusResponse>('/api/auth/status'),

  setupInitialAccess: (data: { email: string; password: string; nome?: string }) =>
    request<AuthSessionResponse>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  login: (identifier: string, password: string) =>
    request<AuthSessionResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),

  forgotPassword: (email: string) =>
    request<{ message: string; mailConfigured: boolean }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  me: (token: string) => request<{ user: AuthUser }>('/api/auth/me', {}, token),

  logout: (token: string) =>
    request<{ message: string }>('/api/auth/logout', { method: 'POST' }, token),

  getDashboard: (token: string) => request<DashboardSummary>('/api/dashboard', {}, token),

  getTutores: (token: string, query = '') => {
    const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
    return request<{ tutores: Tutor[] }>(`/api/tutores${qs}`, {}, token);
  },

  revealTutorCpf: (token: string, id: number) =>
    request<{ cpf: string }>(`/api/tutores/${id}/cpf`, {}, token),

  createTutor: (
    token: string,
    data: { nome: string; cpf: string; telefone: string; email: string; endereco: string }
  ) =>
    request<{ tutor: Tutor }>(
      '/api/tutores',
      { method: 'POST', body: JSON.stringify(data) },
      token
    ),

  updateTutor: (
    token: string,
    id: number,
    data: { nome: string; cpf?: string; telefone: string; email: string; endereco: string }
  ) =>
    request<{ tutor: Tutor }>(
      `/api/tutores/${id}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token
    ),

  deleteTutor: (token: string, id: number) =>
    request<{ message: string }>(`/api/tutores/${id}`, { method: 'DELETE' }, token),

  getPets: (token: string, query = '', tutorId?: number) => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (tutorId) params.set('tutorId', String(tutorId));
    const qs = params.toString() ? `?${params.toString()}` : '';
    return request<{ pets: Pet[] }>(`/api/pets${qs}`, {}, token);
  },

  createPet: (
    token: string,
    data: {
      tutor_id: number;
      nome: string;
      especie: string;
      raca: string;
      sexo: 'Macho' | 'Fêmea';
      data_nascimento: string;
      peso: number;
      observacoes: string;
    }
  ) =>
    request<{ pet: Pet }>(
      '/api/pets',
      { method: 'POST', body: JSON.stringify(data) },
      token
    ),

  updatePet: (
    token: string,
    id: number,
    data: {
      tutor_id: number;
      nome: string;
      especie: string;
      raca: string;
      sexo: 'Macho' | 'Fêmea';
      data_nascimento: string;
      peso: number;
      observacoes: string;
    }
  ) =>
    request<{ pet: Pet }>(
      `/api/pets/${id}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token
    ),

  deletePet: (token: string, id: number) =>
    request<{ message: string }>(`/api/pets/${id}`, { method: 'DELETE' }, token),

  getAgendamentos: (
    token: string,
    filters: { month?: string; date?: string; status?: string } = {}
  ) => {
    const params = new URLSearchParams();
    if (filters.month) params.set('month', filters.month);
    if (filters.date) params.set('date', filters.date);
    if (filters.status) params.set('status', filters.status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return request<{ agendamentos: Agendamento[] }>(`/api/agendamentos${qs}`, {}, token);
  },

  createAgendamento: (
    token: string,
    data: {
      tutor_id: number;
      pet_id: number;
      data_consulta: string;
      horario: string;
      tipo_atendimento: AppointmentType;
      observacoes: string;
      status: AppointmentStatus;
    }
  ) =>
    request<{ agendamento: Agendamento }>(
      '/api/agendamentos',
      { method: 'POST', body: JSON.stringify(data) },
      token
    ),

  updateAgendamento: (
    token: string,
    id: number,
    data: Partial<{
      tutor_id: number;
      pet_id: number;
      data_consulta: string;
      horario: string;
      tipo_atendimento: AppointmentType;
      observacoes: string;
      status: AppointmentStatus;
    }>
  ) =>
    request<{ agendamento: Agendamento }>(
      `/api/agendamentos/${id}`,
      { method: 'PUT', body: JSON.stringify(data) },
      token
    ),

  deleteAgendamento: (token: string, id: number) =>
    request<{ message: string }>(`/api/agendamentos/${id}`, { method: 'DELETE' }, token),
};
