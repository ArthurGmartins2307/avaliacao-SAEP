import { useEffect, useState } from 'react';
import { CalendarPlus, PawPrint, UserPlus } from 'lucide-react';
import { apiClient, ApiError } from '../api/client';
import type { AuthUser, DashboardSummary } from '../types/clinic';
import type { WorkspacePage } from './WorkspaceLayout';

interface DashboardViewProps {
  token: string;
  user: AuthUser;
  onQuickAction: (page: WorkspacePage, openCreate?: boolean) => void;
}

function formatDateBr(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getStatusColorClass(status: string): string {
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

export function DashboardView({ token, user, onQuickAction }: DashboardViewProps) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .getDashboard(token)
      .then((data) => {
        if (active) {
          setSummary(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Erro ao carregar painel.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="space-y-10">
      {/* Greeting & Quick Actions Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#DCE5DD]">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#496753]">
            Painel Administrativo · {user.cargo}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1F2A22] tracking-tight">
            Olá, {user.nome}
          </h1>
          <p className="text-sm text-[#536457]">
            Acompanhe os cadastros da clínica, as próximas consultas e o registro de atividades.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onQuickAction('tutores', true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1F2A22] bg-[#EDF3EE] hover:bg-[#DCE7DE] border border-[#C6D6C9] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-[#496753]" />
            Cadastrar Tutor
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('pets', true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1F2A22] bg-[#EDF3EE] hover:bg-[#DCE7DE] border border-[#C6D6C9] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PawPrint className="w-4 h-4 text-[#496753]" />
            Cadastrar Pet
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('agendamentos', true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FAFBF8] bg-[#496753] hover:bg-[#375140] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4" />
            Novo Agendamento
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-xl bg-[#FDF2F2] border border-[#F2CACA] px-4 py-3 text-sm text-[#8F2424]">
          {error}
        </div>
      )}

      {/* Summary KPI Grid */}
      <section aria-label="Resumo numérico da clínica" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {loading || !summary ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white border border-[#D4E0D6] rounded-xl p-6 h-32 animate-pulse"
            />
          ))
        ) : (
          <>
            <button
              type="button"
              onClick={() => onQuickAction('tutores')}
              className="text-left bg-white hover:bg-[#F7FAF7] border border-[#D4E0D6] rounded-xl p-6 transition-colors cursor-pointer"
            >
              <p className="text-xs font-medium text-[#536457]">Tutores Cadastrados</p>
              <p className="font-editorial text-4xl font-semibold text-[#1F2A22] mt-2 tabular-nums">
                {summary.stats.totalTutores}
              </p>
              <p className="text-xs text-[#496753] mt-2">CPFs protegidos por AES-256-GCM</p>
            </button>

            <button
              type="button"
              onClick={() => onQuickAction('pets')}
              className="text-left bg-white hover:bg-[#F7FAF7] border border-[#D4E0D6] rounded-xl p-6 transition-colors cursor-pointer"
            >
              <p className="text-xs font-medium text-[#536457]">Pets Registrados</p>
              <p className="font-editorial text-4xl font-semibold text-[#1F2A22] mt-2 tabular-nums">
                {summary.stats.totalPets}
              </p>
              <p className="text-xs text-[#496753] mt-2">100% vinculados a tutores</p>
            </button>

            <button
              type="button"
              onClick={() => onQuickAction('agendamentos')}
              className="text-left bg-white hover:bg-[#F7FAF7] border border-[#D4E0D6] rounded-xl p-6 transition-colors cursor-pointer"
            >
              <p className="text-xs font-medium text-[#536457]">Consultas Ativas</p>
              <p className="font-editorial text-4xl font-semibold text-[#1F2A22] mt-2 tabular-nums">
                {summary.stats.consultasAgendadas}
              </p>
              <p className="text-xs text-[#496753] mt-2">Agendadas ou confirmadas</p>
            </button>

            <button
              type="button"
              onClick={() => onQuickAction('agendamentos')}
              className="text-left bg-[#F6F1E6] hover:bg-[#EFE7D6] border border-[#E7DEC9] rounded-xl p-6 transition-colors cursor-pointer"
            >
              <p className="text-xs font-medium text-[#6B5A38]">Agenda do Mês Atual</p>
              <p className="font-editorial text-4xl font-semibold text-[#1F2A22] mt-2 tabular-nums">
                {summary.stats.consultasMesAtual}
              </p>
              <p className="text-xs text-[#6B5A38] mt-2">Atendimentos no mês corrente</p>
            </button>
          </>
        )}
      </section>

      {/* Main Content Split: Upcoming Appointments + Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Upcoming Appointments */}
        <section className="lg:col-span-7 bg-white border border-[#D4E0D6] rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-4 border-b border-[#E7EFE8] pb-4">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#1F2A22]">
                Próximas Consultas
              </h2>
              <p className="text-xs text-[#536457] mt-0.5">
                Atendimentos agendados e confirmados em ordem cronológica
              </p>
            </div>
            <button
              type="button"
              onClick={() => onQuickAction('agendamentos')}
              className="text-xs font-medium text-[#496753] hover:text-[#1F2A22] underline underline-offset-2 whitespace-nowrap cursor-pointer"
            >
              Ver agenda mensal
            </button>
          </div>

          {loading ? (
            <p className="text-sm text-[#536457] py-6">Carregando próximas consultas...</p>
          ) : !summary || summary.proximasConsultas.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[#536457]">Nenhuma consulta pendente no momento.</p>
              <button
                type="button"
                onClick={() => onQuickAction('agendamentos', true)}
                className="px-4 py-2 text-xs font-medium text-[#FAFBF8] bg-[#496753] rounded-lg cursor-pointer"
              >
                Agendar primeira consulta
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#ECF1EC]">
              {summary.proximasConsultas.map((item) => (
                <div
                  key={item.id}
                  className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-[#1F2A22]">
                      <span>{item.pet_nome}</span>
                      <span aria-hidden="true" className="text-[#8CA091]">·</span>
                      <span className="text-[#536457] font-normal">
                        {item.pet_especie} ({item.pet_raca})
                      </span>
                    </div>
                    <p className="text-xs text-[#536457]">
                      Tutor: {item.tutor_nome} · {item.tipo_atendimento}
                    </p>
                  </div>

                  <div className="sm:text-right shrink-0 space-y-0.5">
                    <p className="text-sm font-mono tabular-nums text-[#1F2A22]">
                      {formatDateBr(item.data_consulta)} · {item.horario}
                    </p>
                    <p className={`text-xs font-medium ${getStatusColorClass(item.status)}`}>
                      {item.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Activities */}
        <section className="lg:col-span-5 bg-white border border-[#D4E0D6] rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="border-b border-[#E7EFE8] pb-4">
            <h2 className="font-editorial text-2xl font-semibold text-[#1F2A22]">
              Atividades Recentes
            </h2>
            <p className="text-xs text-[#536457] mt-0.5">
              Histórico operacional sem exposição de dados sensíveis
            </p>
          </div>

          {loading ? (
            <p className="text-sm text-[#536457] py-6">Carregando atividades...</p>
          ) : !summary || summary.atividadesRecentes.length === 0 ? (
            <p className="text-sm text-[#536457] py-6">Nenhuma atividade registrada ainda.</p>
          ) : (
            <ul className="divide-y divide-[#ECF1EC]">
              {summary.atividadesRecentes.map((act) => (
                <li key={act.id} className="py-3.5 first:pt-1 last:pb-1 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#1F2A22]">{act.acao}</span>
                    <span className="text-[#6F8073] font-mono tabular-nums">
                      {act.criado_em.slice(0, 16)}
                    </span>
                  </div>
                  <p className="text-xs text-[#536457]">{act.detalhe}</p>
                  <p className="text-[11px] text-[#7A8C7E]">Por {act.usuario_nome}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
