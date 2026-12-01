import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { apiClient, ApiError } from '../api/client';
import type { Pet, Tutor } from '../types/clinic';
import { calculatePetAgeLabel } from '../utils/clinicRules';

interface PetsViewProps {
  token: string;
  initialOpenCreate?: boolean;
  onConsumeOpenCreate?: () => void;
}

export function PetsView({
  token,
  initialOpenCreate = false,
  onConsumeOpenCreate,
}: PetsViewProps) {
  const [pets, setPets] = useState<Pet[]>([]);
  const [tutores, setTutores] = useState<Tutor[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingPet, setEditingPet] = useState<Pet | null>(null);
  const [tutorId, setTutorId] = useState<string>('');
  const [nome, setNome] = useState('');
  const [especie, setEspecie] = useState('Cão');
  const [raca, setRaca] = useState('');
  const [sexo, setSexo] = useState<'Macho' | 'Fêmea'>('Macho');
  const [dataNascimento, setDataNascimento] = useState('');
  const [peso, setPeso] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Pet | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(
    async (query: string) => {
      setLoading(true);
      try {
        const [petsRes, tutoresRes] = await Promise.all([
          apiClient.getPets(token, query),
          apiClient.getTutores(token),
        ]);
        setPets(petsRes.pets);
        setTutores(tutoresRes.tutores);
        setError(null);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Erro ao carregar pets.');
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    loadData(activeQuery);
  }, [activeQuery, loadData]);

  useEffect(() => {
    if (initialOpenCreate) {
      openCreateModal();
      onConsumeOpenCreate?.();
    }
  }, [initialOpenCreate, onConsumeOpenCreate]);

  function openCreateModal() {
    setEditingPet(null);
    setTutorId('');
    setNome('');
    setEspecie('Cão');
    setRaca('');
    setSexo('Macho');
    setDataNascimento('');
    setPeso('');
    setObservacoes('');
    setFormError(null);
    setFormOpen(true);
  }

  function openEditModal(pet: Pet) {
    setEditingPet(pet);
    setTutorId(String(pet.tutor_id));
    setNome(pet.nome);
    setEspecie(pet.especie);
    setRaca(pet.raca);
    setSexo(pet.sexo);
    setDataNascimento(pet.data_nascimento);
    setPeso(String(pet.peso));
    setObservacoes(pet.observacoes);
    setFormError(null);
    setFormOpen(true);
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setActiveQuery(searchInput);
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsedTutorId = Number(tutorId);
    if (!Number.isInteger(parsedTutorId) || parsedTutorId <= 0) {
      setFormError('Regra obrigatória: todo pet precisa estar associado a um tutor cadastrado.');
      return;
    }
    if (nome.trim().length < 2) {
      setFormError('Informe o nome do animal.');
      return;
    }
    if (!especie.trim() || !raca.trim()) {
      setFormError('Informe a espécie e a raça do animal.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataNascimento)) {
      setFormError('Informe a data de nascimento do pet.');
      return;
    }
    const parsedPeso = Number(peso.replace(',', '.'));
    if (!Number.isFinite(parsedPeso) || parsedPeso <= 0) {
      setFormError('Informe um peso válido em kg (maior que 0).');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        tutor_id: parsedTutorId,
        nome: nome.trim(),
        especie: especie.trim(),
        raca: raca.trim(),
        sexo,
        data_nascimento: dataNascimento,
        peso: parsedPeso,
        observacoes: observacoes.trim(),
      };

      if (editingPet) {
        await apiClient.updatePet(token, editingPet.id, payload);
        setFeedback(`Prontuário de "${payload.nome}" atualizado com sucesso.`);
      } else {
        await apiClient.createPet(token, payload);
        setFeedback(`Pet "${payload.nome}" cadastrado e vinculado ao tutor responsável.`);
      }

      setFormOpen(false);
      await loadData(activeQuery);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Erro ao salvar dados do pet.');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.deletePet(token, deleteTarget.id);
      setFeedback(`Registro do pet "${deleteTarget.nome}" excluído.`);
      setDeleteTarget(null);
      await loadData(activeQuery);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao remover pet.');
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
          <p className="text-xs font-medium text-[#496753]">Vínculo Relacional Obrigatório</p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1F2A22]">
            Gerenciamento de Pets
          </h1>
          <p className="text-sm text-[#536457]">
            Administre os pacientes da clínica. Cada animal permanece obrigatoriamente ligado ao seu
            tutor responsável.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FAFBF8] bg-[#496753] hover:bg-[#375140] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Cadastrar Pet
        </button>
      </div>

      {/* Search */}
      <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="w-4 h-4 text-[#536457] absolute left-3.5 top-1/2 -translate-y-1/2"
          />
          <input
            type="search"
            aria-label="Pesquisar pets"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Pesquisar por nome do pet, espécie, raça ou nome do tutor..."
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
              onClick={() => {
                setSearchInput('');
                setActiveQuery('');
              }}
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

      {/* Editorial Grid of Pet Records */}
      {loading ? (
        <div className="text-sm text-[#536457] py-8">Carregando prontuários de pets...</div>
      ) : pets.length === 0 ? (
        <div className="bg-white border border-[#D4E0D6] rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-[#536457]">
            {activeQuery
              ? `Nenhum pet encontrado para "${activeQuery}".`
              : 'Nenhum animal cadastrado até o momento.'}
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 text-xs font-medium text-[#FAFBF8] bg-[#496753] rounded-lg cursor-pointer"
          >
            Cadastrar primeiro pet
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pets.map((pet) => (
            <article
              key={pet.id}
              className="bg-white border border-[#D4E0D6] rounded-2xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#536457]">
                      {pet.especie} · {pet.raca} · {pet.sexo}
                    </p>
                    <h2 className="font-editorial text-2xl font-semibold text-[#1F2A22] mt-0.5">
                      {pet.nome}
                    </h2>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#536457]">
                    #{pet.id}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 py-3 border-y border-[#ECF1EC] text-xs">
                  <div>
                    <p className="text-[#6F8073]">Idade</p>
                    <p className="font-medium text-[#1F2A22] mt-0.5">
                      {calculatePetAgeLabel(pet.data_nascimento)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#6F8073]">Peso</p>
                    <p className="font-mono tabular-nums font-medium text-[#1F2A22] mt-0.5">
                      {pet.peso.toFixed(1)} kg
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-[#6F8073]">Tutor responsável</p>
                  <p className="text-sm font-medium text-[#1F2A22]">{pet.tutor_nome}</p>
                  {pet.tutor_telefone && (
                    <p className="text-xs font-mono tabular-nums text-[#536457]">
                      {pet.tutor_telefone}
                    </p>
                  )}
                </div>

                <p className="text-xs text-[#536457] leading-relaxed pt-1">
                  {pet.observacoes ? (
                    pet.observacoes
                  ) : (
                    <span className="text-[#8A9B8E] italic">
                      Sem observações clínicas registradas.
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ECF1EC]">
                <button
                  type="button"
                  onClick={() => openEditModal(pet)}
                  aria-label={`Editar pet ${pet.nome}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F2A22] bg-[#EDF3EE] hover:bg-[#DCE7DE] rounded-md cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(pet)}
                  aria-label={`Excluir pet ${pet.nome}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#8F2424] bg-[#FDF2F2] hover:bg-[#F9E1E1] rounded-md cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create / Edit Pet Modal */}
      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pet-form-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A22]/40 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-lg bg-white border border-[#D4E0D6] rounded-2xl p-6 sm:p-7 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-[#E7EFE8] pb-4">
              <div>
                <h2 id="pet-form-title" className="font-editorial text-2xl font-semibold text-[#1F2A22]">
                  {editingPet ? 'Editar Prontuário do Pet' : 'Cadastrar Novo Pet'}
                </h2>
                <p className="text-xs text-[#536457] mt-0.5">
                  Todo animal deve estar vinculado a um tutor previamente cadastrado.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Fechar formulário de pet"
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
                <label htmlFor="pet-tutor" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                  Tutor responsável * (Obrigatório)
                </label>
                <select
                  id="pet-tutor"
                  value={tutorId}
                  onChange={(e) => setTutorId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                >
                  <option value="">Selecione um tutor cadastrado...</option>
                  {tutores.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome} ({t.telefone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pet-nome" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                    Nome do animal *
                  </label>
                  <input
                    id="pet-nome"
                    type="text"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex.: Bento"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                  />
                </div>

                <div>
                  <label htmlFor="pet-especie" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                    Espécie *
                  </label>
                  <select
                    id="pet-especie"
                    value={especie}
                    onChange={(e) => setEspecie(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                  >
                    <option value="Cão">Cão</option>
                    <option value="Gato">Gato</option>
                    <option value="Ave">Ave</option>
                    <option value="Roedor">Roedor</option>
                    <option value="Outro">Outro</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pet-raca" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                    Raça *
                  </label>
                  <input
                    id="pet-raca"
                    type="text"
                    value={raca}
                    onChange={(e) => setRaca(e.target.value)}
                    placeholder="Ex.: Golden Retriever"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                  />
                </div>

                <div>
                  <label htmlFor="pet-sexo" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                    Sexo *
                  </label>
                  <select
                    id="pet-sexo"
                    value={sexo}
                    onChange={(e) => setSexo(e.target.value as 'Macho' | 'Fêmea')}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                  >
                    <option value="Macho">Macho</option>
                    <option value="Fêmea">Fêmea</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pet-nascimento" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                    Data de nascimento *
                  </label>
                  <input
                    id="pet-nascimento"
                    type="date"
                    value={dataNascimento}
                    onChange={(e) => setDataNascimento(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                  />
                </div>

                <div>
                  <label htmlFor="pet-peso" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                    Peso (kg) *
                  </label>
                  <input
                    id="pet-peso"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={peso}
                    onChange={(e) => setPeso(e.target.value)}
                    placeholder="Ex.: 12.5"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pet-obs" className="block text-xs font-medium text-[#3C4D40] mb-1.5">
                  Observações clínicas
                </label>
                <textarea
                  id="pet-obs"
                  rows={3}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Alergias, temperamento, medicações contínuas..."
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
                  {saving ? 'Salvando...' : editingPet ? 'Salvar Alterações' : 'Cadastrar Pet'}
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
          aria-labelledby="delete-pet-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A22]/40 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-md bg-white border border-[#D4E0D6] rounded-2xl p-6 space-y-4">
            <h3 id="delete-pet-title" className="font-editorial text-2xl font-semibold text-[#1F2A22]">
              Confirmar exclusão do pet
            </h3>
            <p className="text-sm text-[#536457] leading-relaxed">
              Deseja remover <strong>{deleteTarget.nome}</strong> do sistema? Os agendamentos
              associados a este animal também serão excluídos.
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
