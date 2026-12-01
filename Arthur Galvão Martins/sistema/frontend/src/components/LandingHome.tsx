import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, Menu, ShieldCheck, X } from 'lucide-react';
import { apiClient, ApiError, type AuthStatusResponse } from '../api/client';
import type { AuthSessionResponse } from '../types/clinic';
import { validateEmail } from '../utils/clinicRules';
import { ClinicLogo } from './ClinicLogo';

interface LandingHomeProps {
  authStatus: AuthStatusResponse | null;
  sessionNotice: string | null;
  onAuthenticated: (session: AuthSessionResponse) => void;
  onOpenDocs: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_veterinarian_editorial_1796129234349.jpg';
const CAT_IMAGE = '/src/assets/images/vet_cat_consultation_1796129234737.jpg';
const DETAIL_IMAGE = '/src/assets/images/pet_care_detail_1796129234427.jpg';

export function LandingHome({
  authStatus,
  sessionNotice,
  onAuthenticated,
  onOpenDocs,
}: LandingHomeProps) {
  const needsSetup = Boolean(authStatus?.needsInitialSetup);
  const [authMode, setAuthMode] = useState<'login' | 'setup'>(needsSetup ? 'setup' : 'login');

  // Login form state
  const [identifier, setIdentifier] = useState('camila@verdevida.vet.br');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run setup state
  const [setupEmail, setSetupEmail] = useState(
    authStatus?.unclaimedStaff?.[0]?.email ?? 'camila@verdevida.vet.br'
  );
  const [setupNome, setSetupNome] = useState(
    authStatus?.unclaimedStaff?.[0]?.nome ?? 'Dra. Camila Mendes'
  );
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStatus, setForgotStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [forgotLoading, setForgotLoading] = useState(false);

  // Resilient image fallback flags
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [catImgFailed, setCatImgFailed] = useState(false);
  const [detailImgFailed, setDetailImgFailed] = useState(false);

  const effectiveMode = needsSetup ? authMode : 'login';

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!identifier.trim() || !password) {
      setError('Preencha o e-mail ou usuário e a senha para entrar.');
      return;
    }

    setLoading(true);
    try {
      const session = await apiClient.login(identifier.trim(), password);
      onAuthenticated(session);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Não foi possível conectar ao servidor da clínica.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSetupSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!validateEmail(setupEmail)) {
      setError('Informe um e-mail institucional válido.');
      return;
    }
    if (setupPassword.length < 6) {
      setError('A senha inicial deve ter no mínimo 6 caracteres.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setError('As senhas digitadas não coincidem.');
      return;
    }

    setLoading(true);
    try {
      const session = await apiClient.setupInitialAccess({
        email: setupEmail.trim(),
        password: setupPassword,
        nome: setupNome.trim(),
      });
      onAuthenticated(session);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Erro ao ativar credencial administrativa.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e: FormEvent) {
    e.preventDefault();
    setForgotStatus(null);
    if (!validateEmail(forgotEmail)) {
      setForgotStatus({ type: 'err', text: 'Digite um endereço de e-mail válido.' });
      return;
    }
    setForgotLoading(true);
    try {
      const res = await apiClient.forgotPassword(forgotEmail.trim());
      setForgotStatus({ type: 'ok', text: res.message });
    } catch (err) {
      setForgotStatus({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Falha ao solicitar redefinição.',
      });
    } finally {
      setForgotLoading(false);
    }
  }

  function scrollToAccess() {
    setMobileMenuOpen(false);
    const el = document.getElementById('acesso-clinica');
    el?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="min-h-screen bg-[#FAFBF8] text-[#1F2A22] flex flex-col">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAFBF8]/95 backdrop-blur-sm border-b border-[#DCE5DD]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-8">
          <a href="#inicio" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#496753] rounded-md">
            <ClinicLogo />
          </a>

          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#536457]"
          >
            <a
              href="#inicio"
              className="hover:text-[#1F2A22] transition-colors whitespace-nowrap shrink-0"
            >
              Início
            </a>
            <a
              href="#cuidados"
              className="hover:text-[#1F2A22] transition-colors whitespace-nowrap shrink-0"
            >
              Cuidados
            </a>
            <a
              href="#seguranca"
              className="hover:text-[#1F2A22] transition-colors whitespace-nowrap shrink-0"
            >
              Segurança
            </a>
            <button
              type="button"
              onClick={onOpenDocs}
              className="hover:text-[#1F2A22] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Documentação
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={scrollToAccess}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-[#FAFBF8] bg-[#496753] hover:bg-[#375140] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#496753]"
            >
              Acessar Painel
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg border border-[#D4E0D6] text-[#1F2A22] hover:bg-[#EDF3EE] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#DCE5DD] bg-[#FAFBF8] px-5 py-4 space-y-3">
            <a
              href="#inicio"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-[#1F2A22]"
            >
              Início
            </a>
            <a
              href="#cuidados"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-[#1F2A22]"
            >
              Cuidados
            </a>
            <a
              href="#seguranca"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-[#1F2A22]"
            >
              Segurança
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenDocs();
              }}
              className="block w-full text-left py-2 text-sm font-medium text-[#1F2A22]"
            >
              Documentação Técnica & DER
            </button>
            <button
              type="button"
              onClick={scrollToAccess}
              className="w-full py-2.5 px-4 text-sm font-medium text-[#FAFBF8] bg-[#496753] rounded-lg"
            >
              Acessar Painel
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Asymmetric Editorial Hero Split: Text + Integrated Login on Left, Expressive Vet Portrait on Right */}
        <section id="inicio" className="max-w-7xl mx-auto px-5 sm:px-8 pt-6 pb-14 lg:pt-8 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left Column: Editorial Headline + Integrated Login */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
              <div className="space-y-3.5">
                <p className="text-xs tracking-wide text-[#536457] font-medium">
                  Medicina Veterinária Integrativa · Gestão Clínica Segura
                </p>
                <h1
                  className="font-editorial font-semibold text-[#1F2A22] leading-[1.04] tracking-tight"
                  style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.45rem)', textWrap: 'balance' }}
                >
                  Cuidado e carinho em cada consulta
                </h1>
                <p className="text-sm sm:text-base leading-relaxed text-[#455449] max-w-xl">
                  Centralize o histórico de tutores, o vínculo clínico de cada animal e a agenda
                  mensal de atendimentos em um ambiente acolhedor, sem planilhas dispersas e com
                  proteção criptográfica para dados pessoais.
                </p>
              </div>

              {/* Integrated Editorial Login Card */}
              <div
                id="acesso-clinica"
                className="bg-white border border-[#D4E0D6] rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7EFE8] pb-4">
                  <div>
                    <h2 className="font-editorial text-2xl font-semibold text-[#1F2A22]">
                      Acesso da Equipe Clínica
                    </h2>
                    <p className="text-xs text-[#536457] mt-0.5">
                      Ambiente protegido com sessão temporizada e auditoria de registros
                    </p>
                  </div>

                  {needsSetup && (
                    <div className="flex items-center gap-1 p-1 bg-[#EDF3EE] rounded-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('setup');
                          setError(null);
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          effectiveMode === 'setup'
                            ? 'bg-white text-[#1F2A22] shadow-xs'
                            : 'text-[#536457] hover:text-[#1F2A22]'
                        }`}
                      >
                        Primeiro Acesso
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('login');
                          setError(null);
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          effectiveMode === 'login'
                            ? 'bg-white text-[#1F2A22] shadow-xs'
                            : 'text-[#536457] hover:text-[#1F2A22]'
                        }`}
                      >
                        Entrar
                      </button>
                    </div>
                  )}
                </div>

                {sessionNotice && (
                  <div
                    role="status"
                    className="rounded-xl bg-[#F6F1E6] border border-[#E2D6BA] px-4 py-3 text-sm text-[#5C4720]"
                  >
                    {sessionNotice}
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#FDF2F2] border border-[#F2CACA] px-4 py-3 text-sm text-[#8F2424]"
                  >
                    {error}
                  </div>
                )}

                {effectiveMode === 'setup' ? (
                  <form onSubmit={handleSetupSubmit} className="space-y-4">
                    <div className="rounded-xl bg-[#F6F1E6] border border-[#E7DEC9] px-4 py-3 text-xs leading-relaxed text-[#57492C]">
                      Configuração inicial: escolha o profissional cadastrado e defina a senha de
                      acesso administrativo. A senha será gravada com hash criptográfico seguro.
                    </div>

                    {authStatus?.unclaimedStaff && authStatus.unclaimedStaff.length > 0 && (
                      <div>
                        <label
                          htmlFor="setup-staff"
                          className="block text-xs font-medium text-[#3C4D40] mb-1.5"
                        >
                          Profissional da clínica
                        </label>
                        <select
                          id="setup-staff"
                          value={setupEmail}
                          onChange={(e) => {
                            const selected = authStatus.unclaimedStaff.find(
                              (s) => s.email === e.target.value
                            );
                            setSetupEmail(e.target.value);
                            if (selected) setSetupNome(selected.nome);
                          }}
                          className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                        >
                          {authStatus.unclaimedStaff.map((staff) => (
                            <option key={staff.id} value={staff.email}>
                              {staff.nome} — {staff.cargo}
                            </option>
                          ))}
                        </select>
                        <p className="text-[11px] font-mono text-[#536457] mt-1">
                          E-mail de acesso: {setupEmail}
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="setup-password"
                          className="block text-xs font-medium text-[#3C4D40] mb-1.5"
                        >
                          Definir senha inicial
                        </label>
                        <input
                          id="setup-password"
                          type="password"
                          value={setupPassword}
                          onChange={(e) => setSetupPassword(e.target.value)}
                          placeholder="Mínimo 6 caracteres"
                          className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] placeholder:text-[#7B8C7F] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="setup-confirm"
                          className="block text-xs font-medium text-[#3C4D40] mb-1.5"
                        >
                          Confirmar senha
                        </label>
                        <input
                          id="setup-confirm"
                          type="password"
                          value={setupConfirm}
                          onChange={(e) => setSetupConfirm(e.target.value)}
                          placeholder="Repita a senha"
                          className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] placeholder:text-[#7B8C7F] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-5 text-sm font-medium text-[#FAFBF8] bg-[#496753] hover:bg-[#375140] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {loading ? 'Ativando acesso...' : 'Ativar Acesso e Entrar'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div>
                      <label
                        htmlFor="login-identifier"
                        className="block text-xs font-medium text-[#3C4D40] mb-1.5"
                      >
                        E-mail ou nome do profissional
                      </label>
                      <input
                        id="login-identifier"
                        type="text"
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="camila@verdevida.vet.br"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] placeholder:text-[#7B8C7F] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="login-password"
                          className="block text-xs font-medium text-[#3C4D40]"
                        >
                          Senha
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotEmail(identifier.includes('@') ? identifier : '');
                            setForgotStatus(null);
                            setForgotOpen(true);
                          }}
                          className="text-xs font-medium text-[#496753] hover:text-[#375140] underline underline-offset-2 cursor-pointer"
                        >
                          Esqueci minha senha
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Digite sua senha"
                          className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] placeholder:text-[#7B8C7F] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#536457] hover:text-[#1F2A22] cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-5 text-sm font-medium text-[#FAFBF8] bg-[#496753] hover:bg-[#375140] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {loading ? 'Validando credenciais...' : 'Entrar no Sistema'}
                    </button>
                  </form>
                )}

                <div className="flex items-center justify-between pt-2 text-xs text-[#536457]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#496753]" />
                    CPFs protegidos com AES-256-GCM
                  </span>
                  <button
                    type="button"
                    onClick={onOpenDocs}
                    className="text-[#496753] hover:text-[#1F2A22] font-medium cursor-pointer"
                  >
                    Ver DER e Guia Técnico
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Large Expressive Editorial Photograph */}
            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-2xl overflow-hidden border border-[#D4E0D6] bg-[#EDF3EE] min-h-[360px] lg:min-h-[540px] relative">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Veterinária examinando um cão golden retriever com tranquilidade em consultório iluminado"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover object-center lg:absolute lg:inset-0"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#EDF3EE] to-[#F6F1E6]">
                    <ShieldCheck className="w-12 h-12 text-[#496753] mb-3" />
                    <p className="font-editorial text-2xl text-[#1F2A22]">
                      Clínica Veterinária Verde Vida
                    </p>
                    <p className="text-sm text-[#536457] mt-1">
                      Atendimento clínico acolhedor para cães e gatos
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Section 01: Editorial Care Highlights */}
        <section id="cuidados" className="border-t border-[#DCE5DD] bg-white">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-medium text-[#496753]">01. Filosofia de Atendimento</p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1F2A22] tracking-tight">
                Protocolos organizados para eliminar falhas no acompanhamento
              </h2>
              <p className="text-base text-[#536457] leading-relaxed">
                Desenvolvido para substituir controles em papel e planilhas desconectadas, garantindo
                rastreabilidade completa entre cada tutor, seu animal e o calendário clínico.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch">
              <article className="md:col-span-7 bg-[#FAFBF8] border border-[#D4E0D6] rounded-2xl overflow-hidden flex flex-col">
                <div className="aspect-[16/10] bg-[#EDF3EE] overflow-hidden">
                  {!catImgFailed ? (
                    <img
                      src={CAT_IMAGE}
                      alt="Veterinária acolhendo um gato rajado durante consulta preventiva"
                      referrerPolicy="no-referrer"
                      onError={() => setCatImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-sm text-[#536457]">
                      Cuidado Felino Especializado
                    </div>
                  )}
                </div>
                <div className="p-6 sm:p-7 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <p className="text-xs text-[#536457]">
                      Prontuário Vinculado · Cães e Gatos · Histórico Unificado
                    </p>
                    <h3 className="font-editorial text-2xl font-semibold text-[#1F2A22]">
                      Cada animal conectado ao seu tutor responsável
                    </h3>
                    <p className="text-sm text-[#455449] leading-relaxed">
                      O sistema impede registros órfãos: todo pet cadastrado possui vínculo
                      relacional obrigatório com um tutor validado, preservando peso, idade e
                      observações clínicas.
                    </p>
                  </div>
                </div>
              </article>

              <article className="md:col-span-5 bg-[#F6F1E6] border border-[#E7DEC9] rounded-2xl overflow-hidden flex flex-col">
                <div className="aspect-[4/3] bg-[#EAE2D0] overflow-hidden">
                  {!detailImgFailed ? (
                    <img
                      src={DETAIL_IMAGE}
                      alt="Estetoscópio veterinário sobre mesa de madeira ao lado de filhote tranquilo"
                      referrerPolicy="no-referrer"
                      onError={() => setDetailImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-sm text-[#57492C]">
                      Agenda Mensal Organizada
                    </div>
                  )}
                </div>
                <div className="p-6 sm:p-7 space-y-2.5 flex-1">
                  <p className="text-xs text-[#6B5A38]">
                    Calendário Mensal · Validação de Horários
                  </p>
                  <h3 className="font-editorial text-2xl font-semibold text-[#1F2A22]">
                    Agendamentos sem conflitos ou perdas
                  </h3>
                  <p className="text-sm text-[#4E4534] leading-relaxed">
                    Consultas agrupadas cronologicamente por mês, com filtros por data e status e
                    bloqueio automático contra choques de horário na recepção.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Section 02: Security & Technical Transparency */}
        <section id="seguranca" className="border-t border-[#DCE5DD] bg-[#FAFBF8]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs font-medium text-[#496753]">02. Segurança & LGPD</p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1F2A22] tracking-tight">
                  Proteção real de dados sensíveis desde o banco de dados
                </h2>
                <p className="text-sm sm:text-base text-[#536457] leading-relaxed">
                  Projetado segundo os princípios de necessidade e segurança da LGPD, mantendo
                  segredos exclusivamente no servidor.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onOpenDocs}
                    className="inline-flex items-center px-5 py-2.5 text-sm font-medium text-[#1F2A22] bg-[#EDF3EE] hover:bg-[#DCE7DE] border border-[#C6D6C9] rounded-lg transition-colors cursor-pointer"
                  >
                    Explorar Arquitetura, DER e Guia Supabase
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="bg-white border border-[#D4E0D6] rounded-xl p-6 space-y-2">
                  <h3 className="font-editorial text-xl font-semibold text-[#1F2A22]">
                    CPF com AES-256-GCM
                  </h3>
                  <p className="text-sm text-[#536457] leading-relaxed">
                    O documento nunca é salvo em texto puro ou Base64 simples. É cifrado no backend
                    com vetor de inicialização único e tag de autenticidade.
                  </p>
                </div>

                <div className="bg-white border border-[#D4E0D6] rounded-xl p-6 space-y-2">
                  <h3 className="font-editorial text-xl font-semibold text-[#1F2A22]">
                    Senhas com Scrypt e Salt
                  </h3>
                  <p className="text-sm text-[#536457] leading-relaxed">
                    Credenciais recebem salt aleatório de 16 bytes e derivação scrypt com comparação
                    em tempo constante no servidor.
                  </p>
                </div>

                <div className="bg-white border border-[#D4E0D6] rounded-xl p-6 space-y-2">
                  <h3 className="font-editorial text-xl font-semibold text-[#1F2A22]">
                    Sessões com Expiração
                  </h3>
                  <p className="text-sm text-[#536457] leading-relaxed">
                    Tokens portadores assinados possuem tempo de validade configurável, expiração
                    validada a cada requisição e encerramento imediato no logout.
                  </p>
                </div>

                <div className="bg-white border border-[#D4E0D6] rounded-xl p-6 space-y-2">
                  <h3 className="font-editorial text-xl font-semibold text-[#1F2A22]">
                    Integridade Relacional
                  </h3>
                  <p className="text-sm text-[#536457] leading-relaxed">
                    Chaves primárias e estrangeiras ativas garantem consistência entre usuários,
                    tutores, pets e agendamentos, com consultas parametrizadas.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#DCE5DD] bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#536457]">
          <span>Clínica Veterinária Verde Vida · Gestão Clínica & Prontuário</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={onOpenDocs}
              className="hover:text-[#1F2A22] transition-colors cursor-pointer"
            >
              Documentação Técnica
            </button>
            <a href="#acesso-clinica" className="hover:text-[#1F2A22] transition-colors">
              Acesso da Equipe
            </a>
          </div>
        </div>
      </footer>

      {/* Forgot Password Dialog */}
      {forgotOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A22]/40 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-md bg-white border border-[#D4E0D6] rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="forgot-title" className="font-editorial text-2xl font-semibold text-[#1F2A22]">
                  Recuperação de senha
                </h3>
                <p className="text-xs text-[#536457] mt-1">
                  Informe o e-mail cadastrado na equipe clínica para registrar a solicitação.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label="Fechar janela de recuperação"
                className="p-1.5 rounded-lg text-[#536457] hover:bg-[#EDF3EE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {forgotStatus && (
              <div
                className={`rounded-xl px-4 py-3 text-xs leading-relaxed border ${
                  forgotStatus.type === 'ok'
                    ? 'bg-[#EDF3EE] border-[#C5D6C8] text-[#284231]'
                    : 'bg-[#FDF2F2] border-[#F2CACA] text-[#8F2424]'
                }`}
              >
                {forgotStatus.text}
              </div>
            )}

            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-xs font-medium text-[#3C4D40] mb-1.5"
                >
                  E-mail profissional
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="seu.nome@verdevida.vet.br"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#EDF3EE] border border-[#D4E0D6] rounded-lg text-[#1F2A22] focus:outline-none focus:ring-2 focus:ring-[#496753]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#536457] hover:bg-[#EDF3EE] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="px-4 py-2 text-sm font-medium text-[#FAFBF8] bg-[#496753] hover:bg-[#375140] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {forgotLoading ? 'Enviando...' : 'Solicitar recuperação'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
