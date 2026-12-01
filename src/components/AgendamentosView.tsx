import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Calendar, Pencil, Plus, Trash2, X } from 'lucide-react';
import { apiClient, ApiError } from '../api/client';
import type {
  Agendamento,
  AppointmentStatus,
  AppointmentType,
  Pet,
  Tutor,
} from '../types/clinic';
import { groupAppointmentsByMonth } from '../utils/clinicRules';

interface AgendamentosViewProps {
  token: string;
  initialOpenCreate?: boolean;
  onConsumeOpenCreate?: () => void;
}

const APPOINTMENT_TYPES: AppointmentType[] = [
  'Consulta Clínica',
  'Vacinação',
  'Retorno',
  'Exame Laboratorial',
  'Cirurgia / Procedimento',
];

const STATUS_OPTIONS: AppointmentStatus[] = [
  'Agendada',
  'Confirmada',
  'Concluída',
  'Cancelada',
];

function formatDateBr(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getStatusClasses(status: AppointmentStatus): string {
  switch (status) {
    case 'Confirmada':
      return 'text-[#2D6A45]';
    case 'Concluída':
      return 'text-[#496753]';
    case 'Cancelada':
      return 'text-[#9B2C2C]';
    default:
      return 'text-[#8C5B12]';
  }
}

export function AgendamentosView({
  token,
  initialOpenCreate = false,
  onConsumeOpenCreate,
}: AgendamentosViewProps) {
  const [agendamentos, setAgendamentos] = useState<Agendamento[]>([]);
  const [tutores, setTutores] = useState<Tutor[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);

  // Filters
  const [filterMonth, setFilterMonth] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Modal Create / Edit
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Agendamento | null>(null);
  const [tutorId, setTutorId] = useState('');
  const [petId, setPetId] = useState('');
  const [dataConsulta, setDataConsulta] = useState('');
  const [horario, setHorario] = useState('10:00');
  const [tipoAtendimento, setTipoAtendimento] = useState<AppointmentType>('Consulta Clínica');
  const [status, setStatus] = useState<AppointmentStatus>('Agendada');
  const [observacoes, setObservacoes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<Agendamento | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [agRes, tutRes, petRes] = await Promise.all([
        apiClient.getAgendamentos(token, {
          month: filterMonth || undefined,
          date: filterDate || undefined,
          status: filterStatus || undefined,
        }),
        apiClient.getTutores(token),
        apiClient.getPets(token),
      ]);
      setAgendamentos(agRes.agendamentos);
      setTutores(tutRes.tutores);
      setPets(petRes.pets);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao carregar agendamentos.');
    } finally {
      setLoading(false);
    }
  }, [token, filterMonth, filterDate, filterStatus]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (initialOpenCreate) {
      openCreateModal();
      onConsumeOpenCreate?.();
    }
  }, [initialOpenCreate, onConsumeOpenCreate]);

  const monthlyGroups = useMemo(() => groupAppointmentsByMonth(agendamentos), [agendamentos]);

  const filteredPetsForTutor = useMemo(() => {
    const tId = Number(tutorId);
    if (!Number.isInteger(tId) || tId <= 0) return [];
    return pets.filter((p) => p.tutor_id === tId);
  }, [pets, tutorId]);

  function openCreateModal() {
    setEditingItem(null);
    setTutorId('');
    setPetId('');
    setDataConsulta('2026-12-15');
    setHorario('10:00');
    setTipoAtendimento('Consulta Clínica');
    setStatus('Agendada');
    setObservacoes('');
    setFormError(null);
    setFormOpen(true);
  }

  function openEditModal(item: Agendamento) {
    setEditingItem(item);
    setTutorId(String(item.tutor_id));
    setPetId(String(item.pet_id));
    setDataConsulta(item.data_consulta);
    setHorario(item.horario);
    setTipoAtendimento(item.tipo_atendimento);
    setStatus(item.status);
    setObservacoes(item.observacoes);
    setFormError(null);
    setFormOpen(true);
  }

  function handleTutorChange(nextTutorId: string) {
    setTutorId(nextTutorId);
    const tId = Number(nextTutorId);
    const tutorPets = pets.filter((p) => p.tutor_id === tId);
    setPetId(tutorPets.length === 1 ? String(tutorPets[0].id) : '');
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsedTutor = Number(tutorId);
    const parsedPet = Number(petId);

    if (!Number.isInteger(parsedTutor) || parsedTutor <= 0) {
      setFormError('Selecione o tutor responsável.');
      return;
    }
    if (!Number.isInteger(parsedPet) || parsedPet <= 0) {
      setFormError('Selecione o pet para a consulta.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataConsulta)) {
      setFormError('Informe uma data válida para a consulta.');
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(horario)) {
      setFormError('Informe um horário válido (HH:MM).');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        tutor_id: parsedTutor,
        pet_id: parsedPet,
        data_consulta: dataConsulta,
        horario,
        tipo_atendimento: tipoAtendimento,
        observacoes: observacoes.trim(),
        status,
      };

      if (editingItem) {
        await apiClient.updateAgendamento(token, editingItem.id, payload);
        setFeedback(
          `Agendamento #${editingItem.id} atualizado para ${formatDateBr(dataConsulta)} às ${horario}.`
        );
      } else {
        await apiClient.createAgendamento(token, payload);
        setFeedback(
          `Consulta agendada para ${formatDateBr(dataConsulta)} às ${horario} com sucesso.`
        );
      }

      setFormOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Erro ao salvar agendamento.');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.deleteAgendamento(token, deleteTarget.id);
      setFeedback(`Agendamento #${deleteTarget.id} removido.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao excluir agendamento.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  function clearFilters() {
    setFilterMonth('');
    setFilterDate('');
    setFilterStatus('');
  }

  const hasFilters = Boolean(filterMonth || filterDate || filterStatus);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE5DD]">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#496753]">
            Organização Mensal · Controle Anti-Conflito
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1F2A22]">
            Agenda de Consultas
          </h1>
          <p className="text-sm text-[#536457]">
            Consultas agrupadas por mês de realização, exibindo o tutor e o pet vinculados.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FAFBF8] bg-[#496753] hover:bg-[#375140] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo Agendamento
        </button>
      </div>

      {/* Filters Bar */}
      <section
        aria-label="Filtros de agendamentos"
        className="bg-white border border-[#D4E0D6] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
      >
        <div>
          <label htmlFor="filter-month" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
            Filtrar por mês
          </label>
          <input
            id="filter-month"
            type="month"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="w-full px-3.5 py-2 text-sm font-mono bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
          />
        </div>

        <div>
          <label htmlFor="filter-date" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
            Filtrar por data específica
          </label>
          <input
            id="filter-date"
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="w-full px-3.5 py-2 text-sm font-mono bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
          />
        </div>

        <div>
          <label htmlFor="filter-status" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
            Status da consulta
          </label>
          <select
            id="filter-status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full px-3.5 py-2 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
          >
            <option value="">Todos os status</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasFilters}
            className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-[#1F2A22] bg-[#EDF3EE] hover:bg-[#DCE7DE] disabled:opacity-45 border border-[#C6D6C9] rounded-lg transition-colors cursor-pointer"
          >
            Limpar Filtros
          </button>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className="rounded-xl bg-[#EDF3EE] border border-[#C5D6C8] px-4 py-3 text-sm text-[#284231] flex items-center justify-between gap-4"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dispensar aviso"
            className="p-1 text-[#496753] hover:text-[#1F2A22] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl bg-[#FDF2F2] border border-[#F2CACA] px-4 py-3 text-sm text-[#8F2424]">
          {error}
        </div>
      )}

      {/* Monthly Grouped Appointments */}
      {loading ? (
        <div className="text-sm text-[#536457] py-8">Carregando agendamentos por mês...</div>
      ) : monthlyGroups.length === 0 ? (
        <div className="bg-white border border-[#D4E0D6] rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-[#536457]">
            Nenhum agendamento encontrado para os filtros aplicados.
          </p>
          <button
            type="button"
            onClick={hasFilters ? clearFilters : openCreateModal}
            className="px-4 py-2 text-xs font-medium text-[#FAFBF8] bg-[#496753] rounded-lg cursor-pointer"
          >
            {hasFilters ? 'Remover filtros' : 'Agendar primeira consulta'}
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {monthlyGroups.map((group) => (
            <section
              key={group.monthKey}
              aria-label={`Consultas de ${group.monthLabel}`}
              className="bg-white border border-[#D4E0D6] rounded-2xl overflow-hidden"
            >
              <div className="px-6 py-4 bg-[#FAFBF8] border-b border-[#DCE5DD] flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-[#496753]" aria-hidden="true" />
                  <h2 className="font-editorial text-2xl font-semibold text-[#1F2A22]">
                    {group.monthLabel}
                  </h2>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#536457]">
                  {group.items.length} {group.items.length === 1 ? 'consulta' : 'consultas'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#ECF1EC] text-xs font-medium text-[#536457]">
                      <th className="py-3 px-6">Data e Horário</th>
                      <th className="py-3 px-6">Pet</th>
                      <th className="py-3 px-6">Tutor Responsável</th>
                      <th className="py-3 px-6">Atendimento</th>
                      <th className="py-3 px-6">Status</th>
                      <th className="py-3 px-6 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECF1EC] text-sm">
                    {group.items.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F8FAF8] transition-colors">
                        <td className="py-4 px-6 align-top whitespace-nowrap">
                          <p className="font-mono text-sm tabular-nums font-medium text-[#1F2A22]">
                            {formatDateBr(item.data_consulta)}
                          </p>
                          <p className="font-mono text-xs tabular-nums text-[#536457] mt-0.5">
                            {item.horario} · ID #{item.id}
                          </p>
                        </td>
                        <td className="py-4 px-6 align-top min-w-[160px]">
                          <p className="font-medium text-[#1F2A22]">{item.pet_nome}</p>
                          <p className="text-xs text-[#536457] mt-0.5">
                            {item.pet_especie} · {item.pet_raca}
                          </p>
                        </td>
                        <td className="py-4 px-6 align-top min-w-[180px]">
                          <p className="font-medium text-[#1F2A22]">{item.tutor_nome}</p>
                          <p className="font-mono text-xs tabular-nums text-[#536457] mt-0.5">
                            {item.tutor_telefone}
                          </p>
                        </td>
                        <td className="py-4 px-6 align-top">
                          <p className="text-[#1F2A22]">{item.tipo_atendimento}</p>
                          {item.observacoes && (
                            <p className="text-xs text-[#536457] mt-0.5 max-w-xs">
                              {item.observacoes}
                            </p>
                          )}
                        </td>
                        <td className="py-4 px-6 align-top whitespace-nowrap">
                          <span className={`text-xs font-medium ${getStatusClasses(item.status)}`}>
                            {item.status}
                          </span>
                        </td>
                        <td className="py-4 px-6 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              aria-label={`Editar consulta de ${item.pet_nome}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1F2A22] bg-[#EDF3EE] hover:bg-[#DCE7DE] rounded-md cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Reagendar / Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Excluir consulta de ${item.pet_nome}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#8F2424] bg-[#FDF2F2] hover:bg-[#F9E1E1] rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Create / Edit Appointment Modal */}
      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="agendamento-form-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A22]/40 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-lg bg-white border border-[#D4E0D6] rounded-2xl p-6 sm:p-7 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-[#E7EFE8] pb-4">
              <div>
                <h2
                  id="agendamento-form-title"
                  className="font-editorial text-2xl font-semibold text-[#1F2A22]"
                >
                  {editingItem ? 'Editar / Reagendar Consulta' : 'Novo Agendamento'}
                </h2>
                <p className="text-xs text-[#536457] mt-0.5">
                  O sistema valida conflitos de horário e vincula tutor e pet.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Fechar formulário de agendamento"
                className="p-1.5 rounded-lg text-[#536457] hover:bg-[#EDF3EE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div role="alert" className="rounded-xl bg-[#FDF2F2] border border-[#F2CACA] px-4 py-3 text-xs text-[#8F2424]">
                {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <label htmlFor="ag-tutor" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                  Tutor responsável *
                </label>
                <select
                  id="ag-tutor"
                  value={tutorId}
                  onChange={(e) => handleTutorChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                >
                  <option value="">Selecione o tutor...</option>
                  {tutores.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome} ({t.telefone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ag-pet" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                  Pet do tutor selecionado *
                </label>
                <select
                  id="ag-pet"
                  value={petId}
                  onChange={(e) => setPetId(e.target.value)}
                  disabled={!tutorId}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#496753]"
                >
                  <option value="">
                    {!tutorId
                      ? 'Selecione primeiro um tutor...'
                      : filteredPetsForTutor.length === 0
                        ? 'Este tutor não possui pets cadastrados'
                        : 'Selecione o pet...'}
                  </option>
                  {filteredPetsForTutor.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome} — {p.especie} ({p.raca})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ag-data" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                    Data da consulta *
                  </label>
                  <input
                    id="ag-data"
                    type="date"
                    value={dataConsulta}
                    onChange={(e) => setDataConsulta(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                  />
                </div>

                <div>
                  <label htmlFor="ag-hora" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                    Horário *
                  </label>
                  <input
                    id="ag-hora"
                    type="time"
                    value={horario}
                    onChange={(e) => setHorario(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ag-tipo" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                    Tipo de atendimento *
                  </label>
                  <select
                    id="ag-tipo"
                    value={tipoAtendimento}
                    onChange={(e) => setTipoAtendimento(e.target.value as AppointmentType)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                  >
                    {APPOINTMENT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ag-status" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                    Status *
                  </label>
                  <select
                    id="ag-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="ag-obs" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                  Observações da consulta
                </label>
                <textarea
                  id="ag-obs"
                  rows={3}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Motivo da consulta, preparo prévio, sintomas..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#536457] hover:bg-[#EDF3EE] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium text-[#FAFBF8] bg-[#496753] hover:bg-[#375140] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {saving ? 'Salvando...' : editingItem ? 'Salvar Alterações' : 'Confirmar Agendamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-ag-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A22]/40 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-md bg-white border border-[#D4E0D6] rounded-2xl p-6 space-y-4">
            <h3 id="delete-ag-title" className="font-editorial text-2xl font-semibold text-[#1F2A22]">
              Excluir agendamento
            </h3>
            <p className="text-sm text-[#536457] leading-relaxed">
              Deseja excluir a consulta de <strong>{deleteTarget.pet_nome}</strong> marcada para{' '}
              <strong>
                {formatDateBr(deleteTarget.data_consulta)} às {deleteTarget.horario}
              </strong>
              ?
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm font-medium text-[#536457] hover:bg-[#EDF3EE] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="px-4 py-2 text-sm font-medium text-white bg-[#9B2C2C] hover:bg-[#7F1D1D] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {deleting ? 'Excluindo...' : 'Confirmar Exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
