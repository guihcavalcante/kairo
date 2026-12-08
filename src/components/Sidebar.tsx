import {
  BookOpen,
  Briefcase,
  LayoutDashboard,
  MessageSquareText,
  Settings,
  TrendingUp,
  X,
} from 'lucide-react';
import type { MacroIndicators, NavTab } from '../types/finance';
import { formatPercent } from '../utils/finance';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  macro: MacroIndicators;
  completedLessonsCount: number;
  totalLessonsCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'portfolio', label: 'Carteira & Mercado', icon: Briefcase },
  { id: 'projections', label: 'Projeções', icon: TrendingUp },
  { id: 'academy', label: 'Academia', icon: BookOpen },
  { id: 'copilot', label: 'Copiloto IA', icon: MessageSquareText },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  macro,
  completedLessonsCount,
  totalLessonsCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (tab: NavTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-[#0C0C0F] border-r border-[#232329]">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-6 border-b border-[#232329]">
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-md bg-violet-600 text-white font-display text-sm font-bold tracking-tight"
          >
            A
          </div>
          <span className="font-display text-base font-semibold tracking-tight text-[#F4F4F5] whitespace-nowrap">
            Ápice
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu de navegação"
          className="lg:hidden rounded-md p-2 text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-violet-500"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Navegação principal" className="flex-1 px-3 py-5 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-violet-500 ${
                isActive
                  ? 'bg-[#191920] text-[#F4F4F5]'
                  : 'text-zinc-400 hover:bg-[#141419] hover:text-zinc-200'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    isActive
                      ? 'text-violet-400'
                      : 'text-zinc-500 group-hover:text-zinc-300'
                  }`}
                />
                <span>{item.label}</span>
              </span>
              {item.id === 'academy' && (
                <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                  {completedLessonsCount}/{totalLessonsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Quiet Macro Reference Footer */}
      <div className="border-t border-[#232329] px-5 py-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs text-zinc-500">
          <span>Indicadores BCB</span>
          <span>{macro.source === 'bcb_live' ? 'Ao vivo' : 'Referência'}</span>
        </div>
        <div className="grid grid-cols-2 gap-3 pt-0.5">
          <div>
            <div className="text-[11px] text-zinc-500">Selic Meta</div>
            <div className="font-mono text-sm font-medium tabular-nums text-zinc-200">
              {formatPercent(macro.selicMeta)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">CDI Anual</div>
            <div className="font-mono text-sm font-medium tabular-nums text-zinc-200">
              {formatPercent(macro.cdiAnnual)}
            </div>
          </div>
        </div>
        <div className="text-[11px] text-zinc-500 truncate">
          Ref. {macro.referenceDate} · IPCA {formatPercent(macro.ipcaAnnualEstimate)}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[248px]">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="fixed inset-y-0 left-0 w-[264px] max-w-[85vw]">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
