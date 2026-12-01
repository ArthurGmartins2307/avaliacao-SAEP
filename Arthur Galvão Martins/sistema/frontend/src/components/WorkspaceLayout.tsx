import { useEffect, useState, type ReactNode } from 'react';
import {
  BookOpen,
  CalendarDays,
  LayoutDashboard,
  LogOut,
  Menu,
  PawPrint,
  Users,
  X,
} from 'lucide-react';
import type { AuthUser } from '../types/clinic';
import { ClinicLogo } from './ClinicLogo';

export type WorkspacePage = 'dashboard' | 'tutores' | 'pets' | 'agendamentos' | 'documentacao';

interface WorkspaceLayoutProps {
  user: AuthUser;
  expiresAt: string;
  activePage: WorkspacePage;
  onNavigate: (page: WorkspacePage) => void;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: WorkspacePage; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Painel', icon: LayoutDashboard },
  { id: 'tutores', label: 'Tutores', icon: Users },
  { id: 'pets', label: 'Pets', icon: PawPrint },
  { id: 'agendamentos', label: 'Agendamentos', icon: CalendarDays },
  { id: 'documentacao', label: 'Documentação', icon: BookOpen },
];

function formatRemaining(expiresAtIso: string): string {
  const diffMs = Math.max(0, new Date(expiresAtIso).getTime() - Date.now());
  const totalSec = Math.floor(diffMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function WorkspaceLayout({
  user,
  expiresAt,
  activePage,
  onNavigate,
  onLogout,
  children,
}: WorkspaceLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [remaining, setRemaining] = useState(() => formatRemaining(expiresAt));

  useEffect(() => {
    setRemaining(formatRemaining(expiresAt));
    const timer = setInterval(() => {
      setRemaining(formatRemaining(expiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  function handleNav(page: WorkspacePage) {
    setMobileOpen(false);
    onNavigate(page);
  }

  return (
    <div className="min-h-screen bg-[#FAFBF8] text-[#1F2A22] flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#FAFBF8]/95 backdrop-blur-sm border-b border-[#DCE5DD]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-3.5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#496753] rounded-md"
            >
              <ClinicLogo />
            </button>

            <nav aria-label="Menu principal da clínica" className="hidden lg:flex items-center gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#EDF3EE] text-[#1F2A22]'
                        : 'text-[#536457] hover:text-[#1F2A22] hover:bg-[#F3F6F3]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <div className="hidden sm:flex flex-col items-end text-right">
              <span className="text-xs font-medium text-[#1F2A22] whitespace-nowrap">
                {user.nome}
              </span>
              <span className="text-[11px] text-[#536457] font-mono tabular-nums whitespace-nowrap">
                Sessão: {remaining}
              </span>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1F2A22] bg-[#EDF3EE] hover:bg-[#DCE7DE] border border-[#C6D6C9] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Encerrar Sessão
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Fechar navegação' : 'Abrir navegação'}
              aria-expanded={mobileOpen}
              className="lg:hidden p-2 rounded-lg border border-[#D4E0D6] text-[#1F2A22] hover:bg-[#EDF3EE] cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Hamburger Menu */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#DCE5DD] bg-[#FAFBF8] px-5 py-4 space-y-2">
            <div className="pb-3 mb-2 border-b border-[#E5ECE6] flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-[#1F2A22]">{user.nome}</p>
                <p className="text-xs text-[#536457]">{user.cargo}</p>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#536457]">
                Sessão: {remaining}
              </span>
            </div>

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                    active ? 'bg-[#EDF3EE] text-[#1F2A22]' : 'text-[#536457] hover:bg-[#F3F6F3]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={onLogout}
              className="w-full mt-2 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#8F2424] bg-[#FDF2F2] border border-[#F2CACA] rounded-lg cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Encerrar Sessão
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-10">
        {children}
      </main>
    </div>
  );
}
