import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { apiClient, ApiError } from '../api/client';
import type { Tutor } from '../types/clinic';
import {
  cleanDigits,
  formatCpf,
  formatPhone,
  validateCpf,
  validateEmail,
} from '../utils/clinicRules';

interface TutoresViewProps {
  token: string;
  initialOpenCreate?: boolean;
  onConsumeOpenCreate?: () => void;
}

export function TutoresView({
  token,
  initialOpenCreate = false,
  onConsumeOpenCreate,
}: TutoresViewProps) {
  const [tutores, setTutores] = useState<Tutor[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Revealed CPFs map (LGPD: on-demand decryption per tutor)
  const [revealedCpfs, setRevealedCpfs] = useState<Record<number, string>>({});
  const [revealingId, setRevealingId] = useState<number | null>(null);

  // Modal Create/Edit
  const [formOpen, setFormOpen] = useState(false);
  const [editingTutor, setEditingTutor] = useState<Tutor | null>(null);
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [endereco, setEndereco] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<Tutor | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadTutores = useCallback(
    async (query: string) => {
      setLoading(true);
      try {
        const res = await apiClient.getTutores(token, query);
        setTutores(res.tutores);
        setError(null);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Erro ao carregar lista de tutores.');
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    loadTutores(activeQuery);
  }, [activeQuery, loadTutores]);

  useEffect(() => {
    if (initialOpenCreate) {
      openCreateModal();
      onConsumeOpenCreate?.();
    }
  }, [initialOpenCreate, onConsumeOpenCreate]);

  function openCreateModal() {
    setEditingTutor(null);
    setNome('');
    setCpf('');
    setTelefone('');
    setEmail('');
    setEndereco('');
    setFormError(null);
    setFormOpen(true);
  }

  function openEditModal(tutor: Tutor) {
    setEditingTutor(tutor);
    setNome(tutor.nome);
    setCpf(''); // Optional on edit unless changing CPF
    setTelefone(tutor.telefone);
    setEmail(tutor.email);
    setEndereco(tutor.endereco);
    setFormError(null);
    setFormOpen(true);
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setActiveQuery(searchInput);
  }

  function handleClearSearch() {
    setSearchInput('');
    setActiveQuery('');
  }

  async function toggleRevealCpf(tutor: Tutor) {
    if (revealedCpfs[tutor.id]) {
      setRevealedCpfs((prev) => {
        const next = { ...prev };
        delete next[tutor.id];
        return next;
      });
      return;
    }

    setRevealingId(tutor.id);
    setError(null);
    try {
      const res = await apiClient.revealTutorCpf(token, tutor.id);
      setRevealedCpfs((prev) => ({ ...prev, [tutor.id]: res.cpf }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Falha ao descriptografar CPF.');
    } finally {
      setRevealingId(null);
    }
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (nome.trim().length < 3) {
      setFormError('Informe o nome completo do tutor (mínimo 3 caracteres).');
      return;
    }
    if (!editingTutor && !validateCpf(cpf)) {
      setFormError('Informe um CPF válido (11 dígitos com dígito verificador correto).');
      return;
    }
    if (editingTutor && cpf.trim().length > 0 && !validateCpf(cpf)) {
      setFormError('O novo CPF informado é inválido.');
      return;
    }
    if (cleanDigits(telefone).length < 10) {
      setFormError('Informe um telefone válido com DDD.');
      return;
    }
    if (!validateEmail(email)) {
      setFormError('Informe um endereço de e-mail válido.');
      return;
    }
    if (endereco.trim().length < 5) {
      setFormError('Informe o endereço completo do tutor.');
      return;
    }

    setSaving(true);
    try {
      if (editingTutor) {
        await apiClient.updateTutor(token, editingTutor.id, {
          nome: nome.trim(),
          cpf: cpf.trim() ? cpf : undefined,
          telefone,
          email: email.trim(),
          endereco: endereco.trim(),
        });
        setFeedback(`Cadastro de "${nome.trim()}" atualizado com sucesso.`);
        setRevealedCpfs((prev) => {
          const next = { ...prev };
          delete next[editingTutor.id];
          return next;
        });
      } else {
        await apiClient.createTutor(token, {
          nome: nome.trim(),
          cpf,
          telefone,
          email: email.trim(),
          endereco: endereco.trim(),
        });
        setFeedback(`Tutor "${nome.trim()}" cadastrado com CPF criptografado (AES-256-GCM).`);
      }

      setFormOpen(false);
      await loadTutores(activeQuery);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Erro ao salvar cadastro.');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.deleteTutor(token, deleteTarget.id);
      setFeedback(`Tutor "${deleteTarget.nome}" removido do sistema.`);
      setDeleteTarget(null);
      await loadTutores(activeQuery);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao remover tutor.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE5DD]">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#496753]">LGPD · Criptografia AES-256-GCM</p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1F2A22]">
            Gerenciamento de Tutores
          </h1>
          <p className="text-sm text-[#536457]">
            Cadastre, pesquise e atualize responsáveis. O CPF é mantido cifrado no banco de dados.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FAFBF8] bg-[#496753] hover:bg-[#375140] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Cadastrar Tutor
        </button>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="w-4 h-4 text-[#536457] absolute left-3.5 top-1/2 -translate-y-1/2"
          />
          <input
            type="search"
            aria-label="Pesquisar tutores"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Pesquisar por nome, e-mail, telefone ou endereço..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] placeholder:text-[#7B8C7F] focus:outline-none focus:ring-2 focus:ring-[#496753]"
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-medium text-[#FAFBF8] bg-[#496753] hover:bg-[#375140] rounded-lg transition-colors cursor-pointer"
          >
            Pesquisar
          </button>
          {activeQuery && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="px-4 py-2.5 text-sm font-medium text-[#536457] bg-white border border-[#D4E0D6] hover:bg-[#EDF3EE] rounded-lg transition-colors cursor-pointer"
            >
              Limpar
            </button>
          )}
        </div>
      </form>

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

      {/* Tutors Table / Responsive Cards */}
      <div className="bg-white border border-[#D4E0D6] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-[#536457]">Carregando tutores...</div>
        ) : tutores.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-[#536457]">
              {activeQuery
                ? `Nenhum tutor encontrado para "${activeQuery}".`
                : 'Nenhum tutor cadastrado no sistema.'}
            </p>
            {activeQuery ? (
              <button
                type="button"
                onClick={handleClearSearch}
                className="px-4 py-2 text-xs font-medium text-[#1F2A22] bg-[#EDF3EE] rounded-lg cursor-pointer"
              >
                Mostrar todos os tutores
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreateModal}
                className="px-4 py-2 text-xs font-medium text-[#FAFBF8] bg-[#496753] rounded-lg cursor-pointer"
              >
                Cadastrar primeiro tutor
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE5DD] bg-[#FAFBF8] text-xs font-medium text-[#536457]">
                  <th className="py-3.5 px-5">Nome e Endereço</th>
                  <th className="py-3.5 px-5">CPF (Protegido)</th>
                  <th className="py-3.5 px-5">Contato</th>
                  <th className="py-3.5 px-5 text-right">Pets</th>
                  <th className="py-3.5 px-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECF1EC] text-sm">
                {tutores.map((tutor) => {
                  const revealed = revealedCpfs[tutor.id];
                  return (
                    <tr key={tutor.id} className="hover:bg-[#F8FAF8] transition-colors">
                      <td className="py-4 px-5 align-top">
                        <p className="font-medium text-[#1F2A22]">{tutor.nome}</p>
                        <p className="text-xs text-[#536457] mt-0.5">{tutor.endereco}</p>
                        <p className="text-[11px] text-[#7A8C7E] font-mono tabular-nums mt-1">
                          ID #{tutor.id} · Cadastro {tutor.data_cadastro.slice(0, 10)}
                        </p>
                      </td>
                      <td className="py-4 px-5 align-top whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs tabular-nums text-[#1F2A22]">
                            {revealed ?? tutor.cpf_mascarado}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleRevealCpf(tutor)}
                            disabled={revealingId === tutor.id}
                            aria-label={
                              revealed ? `Ocultar CPF de ${tutor.nome}` : `Revelar CPF de ${tutor.nome}`
                            }
                            className="p-1.5 rounded-md text-[#496753] hover:bg-[#EDF3EE] cursor-pointer"
                            title={revealed ? 'Ocultar CPF' : 'Descriptografar e revelar CPF'}
                          >
                            {revealed ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-4 px-5 align-top">
                        <p className="font-mono text-xs tabular-nums text-[#1F2A22]">
                          {tutor.telefone}
                        </p>
                        <p className="text-xs text-[#536457] mt-0.5">{tutor.email}</p>
                      </td>
                      <td className="py-4 px-5 align-top text-right font-mono tabular-nums text-[#1F2A22]">
                        {tutor.pets_count ?? 0}
                      </td>
                      <td className="py-4 px-5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(tutor)}
                            aria-label={`Editar tutor ${tutor.nome}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1F2A22] bg-[#EDF3EE] hover:bg-[#DCE7DE] rounded-md cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(tutor)}
                            aria-label={`Excluir tutor ${tutor.nome}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#8F2424] bg-[#FDF2F2] hover:bg-[#F9E1E1] rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Excluir
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Tutor Modal */}
      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tutor-form-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A22]/40 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-lg bg-white border border-[#D4E0D6] rounded-2xl p-6 sm:p-7 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-[#E7EFE8] pb-4">
              <div>
                <h2 id="tutor-form-title" className="font-editorial text-2xl font-semibold text-[#1F2A22]">
                  {editingTutor ? 'Editar Tutor' : 'Cadastrar Novo Tutor'}
                </h2>
                <p className="text-xs text-[#536457] mt-0.5">
                  O CPF será validado e criptografado via AES-256-GCM antes da gravação.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Fechar formulário de tutor"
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
                <label htmlFor="tutor-nome" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                  Nome completo *
                </label>
                <input
                  id="tutor-nome"
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Mariana Almeida Costa"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="tutor-cpf" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                    {editingTutor ? 'Novo CPF (opcional para manter atual)' : 'CPF *'}
                  </label>
                  <input
                    id="tutor-cpf"
                    type="text"
                    value={cpf}
                    onChange={(e) => setCpf(formatCpf(e.target.value))}
                    placeholder={editingTutor ? editingTutor.cpf_mascarado : '000.000.000-00'}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                  />
                </div>

                <div>
                  <label htmlFor="tutor-telefone" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                    Telefone *
                  </label>
                  <input
                    id="tutor-telefone"
                    type="tel"
                    value={telefone}
                    onChange={(e) => setTelefone(formatPhone(e.target.value))}
                    placeholder="(11) 99999-9999"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tutor-email" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                  E-mail *
                </label>
                <input
                  id="tutor-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tutor@exemplo.com.br"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                />
              </div>

              <div>
                <label htmlFor="tutor-endereco" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                  Endereço completo *
                </label>
                <input
                  id="tutor-endereco"
                  type="text"
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                  placeholder="Rua, número, bairro e cidade/UF"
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
                  {saving ? 'Salvando...' : editingTutor ? 'Salvar Alterações' : 'Cadastrar Tutor'}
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
          aria-labelledby="delete-tutor-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A22]/40 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-md bg-white border border-[#D4E0D6] rounded-2xl p-6 space-y-4">
            <h3 id="delete-tutor-title" className="font-editorial text-2xl font-semibold text-[#1F2A22]">
              Confirmar exclusão
            </h3>
            <p className="text-sm text-[#536457] leading-relaxed">
              Deseja excluir o cadastro de <strong>{deleteTarget.nome}</strong>? Os pets e
              agendamentos vinculados a este tutor também serão removidos pela integridade
              relacional.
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
