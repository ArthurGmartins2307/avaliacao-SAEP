import { useCallback, useEffect, useState } from 'react';
import { apiClient, setSessionExpiryHandler, type AuthStatusResponse } from './api/client';
import { AgendamentosView } from './components/AgendamentosView';
import { DashboardView } from './components/DashboardView';
import { DocsView } from './components/DocsView';
import { LandingHome } from './components/LandingHome';
import { PetsView } from './components/PetsView';
import { TutoresView } from './components/TutoresView';
import { WorkspaceLayout, type WorkspacePage } from './components/WorkspaceLayout';
import type { AuthSessionResponse, AuthUser } from './types/clinic';

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  // Token and session state kept strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const [publicDocsOpen, setPublicDocsOpen] = useState(false);
  const [activePage, setActivePage] = useState<WorkspacePage>('dashboard');
  const [openCreatePending, setOpenCreatePending] = useState<WorkspacePage | null>(null);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await apiClient.getAuthStatus();
      setAuthStatus(status);
    } catch {
      // Keep previous status if transient network failure
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuthStatus();
  }, [refreshAuthStatus]);

  useEffect(() => {
    setSessionExpiryHandler((message) => {
      setToken(null);
      setUser(null);
      setExpiresAt(null);
      setActivePage('dashboard');
      setSessionNotice(message);
    });
    return () => setSessionExpiryHandler(null);
  }, []);

  // Client-side proactive check for session expiration
  useEffect(() => {
    if (!token || !expiresAt) return;
    const msLeft = new Date(expiresAt).getTime() - Date.now();
    if (msLeft <= 0) {
      setToken(null);
      setUser(null);
      setExpiresAt(null);
      setSessionNotice('Sua sessão expirou por segurança. Faça login novamente para continuar.');
      return;
    }

    const timer = setTimeout(() => {
      setToken(null);
      setUser(null);
      setExpiresAt(null);
      setActivePage('dashboard');
      setSessionNotice('Sua sessão expirou por segurança. Faça login novamente para continuar.');
    }, msLeft + 500);

    return () => clearTimeout(timer);
  }, [token, expiresAt]);

  function handleAuthenticated(session: AuthSessionResponse) {
    setToken(session.token);
    setUser(session.user);
    setExpiresAt(session.expiresAt);
    setSessionNotice(null);
    setPublicDocsOpen(false);
    setActivePage('dashboard');
    refreshAuthStatus();
  }

  async function handleLogout() {
    if (token) {
      await apiClient.logout(token).catch(() => {});
    }
    setToken(null);
    setUser(null);
    setExpiresAt(null);
    setActivePage('dashboard');
    setSessionNotice('Sessão encerrada com segurança.');
    refreshAuthStatus();
  }

  function handleQuickAction(page: WorkspacePage, openCreate = false) {
    setActivePage(page);
    setOpenCreatePending(openCreate ? page : null);
  }

  if (statusLoading) {
    return (
      <div className="min-h-screen bg-[#FAFBF8] flex items-center justify-center text-sm text-[#536457]">
        Carregando sistema da Clínica Verde Vida...
      </div>
    );
  }

  if (!token || !user || !expiresAt) {
    if (publicDocsOpen) {
      return <DocsView isStandalone onBack={() => setPublicDocsOpen(false)} />;
    }
    return (
      <LandingHome
        authStatus={authStatus}
        sessionNotice={sessionNotice}
        onAuthenticated={handleAuthenticated}
        onOpenDocs={() => setPublicDocsOpen(true)}
      />
    );
  }

  return (
    <WorkspaceLayout
      user={user}
      expiresAt={expiresAt}
      activePage={activePage}
      onNavigate={(page) => {
        setActivePage(page);
        setOpenCreatePending(null);
      }}
      onLogout={handleLogout}
    >
      {activePage === 'dashboard' && (
        <DashboardView token={token} user={user} onQuickAction={handleQuickAction} />
      )}
      {activePage === 'tutores' && (
        <TutoresView
          token={token}
          initialOpenCreate={openCreatePending === 'tutores'}
          onConsumeOpenCreate={() => setOpenCreatePending(null)}
        />
      )}
      {activePage === 'pets' && (
        <PetsView
          token={token}
          initialOpenCreate={openCreatePending === 'pets'}
          onConsumeOpenCreate={() => setOpenCreatePending(null)}
        />
      )}
      {activePage === 'agendamentos' && (
        <AgendamentosView
          token={token}
          initialOpenCreate={openCreatePending === 'agendamentos'}
          onConsumeOpenCreate={() => setOpenCreatePending(null)}
        />
      )}
      {activePage === 'documentacao' && <DocsView isStandalone={false} />}
    </WorkspaceLayout>
  );
}
