import { useCallback, useEffect, useMemo, useState } from 'react';
import { Menu, Plus, RefreshCw } from 'lucide-react';
import type {
  MacroIndicators,
  MarketQuote,
  NavTab,
} from './types/finance';
import {
  ACADEMY_MODULES,
  DEFAULT_MACRO_INDICATORS,
  PUBLIC_BRAPI_TICKERS,
} from './data/seedData';
import {
  fetchMacroIndicators,
  fetchMarketQuotes,
  fetchServerHealth,
  type HealthStatus,
} from './services/api';
import { usePortalState } from './hooks/usePortalState';
import {
  calculateAccountsSummary,
  calculateCashflowSummary,
  calculateDiversificationInsights,
  calculatePortfolioMetrics,
  formatPercent,
  getAvailableTransactionMonths,
} from './utils/finance';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { PortfolioView } from './components/PortfolioView';
import { ProjectionsView } from './components/ProjectionsView';
import { AcademyView } from './components/AcademyView';
import { CopilotView } from './components/CopilotView';
import { SettingsView } from './components/SettingsView';

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'Dashboard & Fluxo',
  portfolio: 'Carteira & Radar',
  projections: 'Laboratório de Projeções',
  academy: 'Academia na Prática',
  copilot: 'Copiloto IA',
  settings: 'Configurações & Backup',
};

export default function App() {
  const {
    state,
    addAccount,
    updateAccountBalance,
    deleteAccount,
    addTransaction,
    deleteTransaction,
    addGoal,
    contributeGoal,
    deleteGoal,
    addAsset,
    buyMoreAsset,
    updateAssetThesis,
    deleteAsset,
    toggleLessonComplete,
    markQuizCompleted,
    addWatchlistTicker,
    removeWatchlistTicker,
    updateSettings,
    appendChatMessages,
    clearChatHistory,
    importState,
    clearPersonalData,
    loadDemoData,
  } = usePortalState();

  const currentMonth = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [macro, setMacro] = useState<MacroIndicators>(DEFAULT_MACRO_INDICATORS);
  const [loadingMacro, setLoadingMacro] = useState(false);

  const [quotes, setQuotes] = useState<Record<string, MarketQuote>>({});
  const [unavailableTickers, setUnavailableTickers] = useState<string[]>([]);
  const [quotesMode, setQuotesMode] = useState<
    'authenticated' | 'public_fallback' | 'offline'
  >('public_fallback');
  const [quotesWarning, setQuotesWarning] = useState<string | null>(null);
  const [loadingQuotes, setLoadingQuotes] = useState(false);

  const [health, setHealth] = useState<HealthStatus>({
    ok: false,
    geminiConfigured: false,
    serverBrapiConfigured: false,
  });

  // Trigger counters for Top Bar primary actions and Dashboard -> Projections handoff
  const [txModalTrigger, setTxModalTrigger] = useState(0);
  const [assetModalTrigger, setAssetModalTrigger] = useState(0);
  const [projectionsSyncTrigger, setProjectionsSyncTrigger] = useState(0);
  const [copilotPrefill, setCopilotPrefill] = useState<string | null>(null);

  const b3TickersToTrack = useMemo(() => {
    const fromPortfolio = state.assets
      .filter(
        (a) =>
          a.assetClass === 'Ações' ||
          a.assetClass === 'FIIs' ||
          a.assetClass === 'ETFs'
      )
      .map((a) => a.ticker.trim().toUpperCase())
      .filter((t) => /^[A-Z0-9]{4,7}$/.test(t));

    return Array.from(
      new Set([
        ...state.settings.watchlistTickers,
        ...fromPortfolio,
        ...PUBLIC_BRAPI_TICKERS,
      ])
    );
  }, [state.assets, state.settings.watchlistTickers]);

  const loadMacro = useCallback(async (force = false) => {
    setLoadingMacro(true);
    const data = await fetchMacroIndicators(force);
    setMacro(data);
    setLoadingMacro(false);
  }, []);

  const loadQuotes = useCallback(
    async (overrideToken?: string) => {
      setLoadingQuotes(true);
      const tokenToUse =
        overrideToken !== undefined ? overrideToken : state.settings.brapiToken;
      const res = await fetchMarketQuotes(b3TickersToTrack, tokenToUse);
      setQuotes(res.quotes);
      setUnavailableTickers(res.unavailableTickers ?? []);
      setQuotesMode(res.mode);
      setQuotesWarning(res.warning);
      setLoadingQuotes(false);
    },
    [b3TickersToTrack, state.settings.brapiToken]
  );

  useEffect(() => {
    void loadMacro(false);
    void fetchServerHealth().then(setHealth);
  }, [loadMacro]);

  useEffect(() => {
    void loadQuotes();
  }, [loadQuotes]);

  const availableMonths = useMemo(
    () => getAvailableTransactionMonths(state.transactions, currentMonth),
    [state.transactions, currentMonth]
  );

  const activeMonthPrefix = selectedMonth === 'all' ? undefined : selectedMonth;

  const cashflow = useMemo(
    () => calculateCashflowSummary(state.transactions, activeMonthPrefix),
    [state.transactions, activeMonthPrefix]
  );

  const accountsSummary = useMemo(
    () => calculateAccountsSummary(state.accounts),
    [state.accounts]
  );

  const portfolioMetrics = useMemo(
    () => calculatePortfolioMetrics(state.assets, quotes),
    [state.assets, quotes]
  );

  const diversificationInsights = useMemo(
    () =>
      calculateDiversificationInsights(
        portfolioMetrics,
        state.settings.targetFixedIncomePct
      ),
    [portfolioMetrics, state.settings.targetFixedIncomePct]
  );

  const housingExpense = useMemo(() => {
    return state.transactions
      .filter(
        (t) =>
          t.type === 'expense' &&
          t.category === 'Moradia' &&
          (!activeMonthPrefix || t.date.startsWith(activeMonthPrefix))
      )
      .reduce((acc, t) => acc + t.amount, 0);
  }, [state.transactions, activeMonthPrefix]);

  const handleAskCopilotFromAcademy = (prompt: string) => {
    setCopilotPrefill(prompt);
    setActiveTab('copilot');
  };

  const handleSimulateInvestablePower = () => {
    setProjectionsSyncTrigger((n) => n + 1);
    setActiveTab('projections');
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] overflow-x-clip">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        macro={macro}
        completedLessonsCount={state.completedLessons.length}
        totalLessonsCount={ACADEMY_MODULES.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Wrapper */}
      <div className="lg:pl-[248px] flex min-h-screen flex-col min-w-0">
        {/* Clean Top Bar Contract */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#232329] bg-[#09090B]/95 backdrop-blur-sm px-4 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu de navegação"
              className="lg:hidden rounded-lg p-2 text-zinc-400 hover:bg-[#16161C] hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-violet-500"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-zinc-500 whitespace-nowrap">
                Kairo
              </span>
              <span
                aria-hidden="true"
                className="hidden sm:inline text-zinc-700"
              >
                /
              </span>
              <h1 className="font-display text-base font-semibold tracking-tight text-[#F4F4F5] truncate">
                {TAB_TITLES[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {/* Live Macro compact readout (unboxed tabular metadata) */}
            <div className="hidden md:flex items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums whitespace-nowrap">
              <span>Selic {formatPercent(macro.selicMeta)}</span>
              <span aria-hidden="true" className="text-zinc-700">
                ·
              </span>
              <span>CDI {formatPercent(macro.cdiAnnual)}</span>
            </div>

            {/* Single Contextual Primary Action */}
            {activeTab === 'dashboard' && (
              <button
                type="button"
                onClick={() => setTxModalTrigger((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Novo lançamento</span>
              </button>
            )}

            {activeTab === 'portfolio' && (
              <button
                type="button"
                onClick={() => setAssetModalTrigger((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Novo ativo</span>
              </button>
            )}

            {(activeTab === 'projections' || activeTab === 'academy') && (
              <button
                type="button"
                onClick={() => void loadMacro(true)}
                disabled={loadingMacro}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#32323B] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-[#191920] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingMacro ? 'animate-spin' : ''}`}
                />
                <span>Atualizar Selic</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Active Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-7">
          {activeTab === 'dashboard' && (
            <DashboardView
              accounts={state.accounts}
              accountsSummary={accountsSummary}
              transactions={state.transactions}
              goals={state.goals}
              portfolioTotalValue={portfolioMetrics.totalMarketValue}
              macro={macro}
              selectedMonth={selectedMonth}
              currentMonth={currentMonth}
              availableMonths={availableMonths}
              onSelectMonth={setSelectedMonth}
              onAddAccount={addAccount}
              onUpdateAccountBalance={updateAccountBalance}
              onDeleteAccount={deleteAccount}
              onAddTransaction={addTransaction}
              onDeleteTransaction={deleteTransaction}
              onAddGoal={addGoal}
              onContributeGoal={contributeGoal}
              onDeleteGoal={deleteGoal}
              onLoadDemoData={loadDemoData}
              onSimulateInvestablePower={handleSimulateInvestablePower}
              openTxModalTrigger={txModalTrigger}
            />
          )}

          {activeTab === 'portfolio' && (
            <PortfolioView
              metrics={portfolioMetrics}
              diversification={diversificationInsights}
              quotes={quotes}
              unavailableTickers={unavailableTickers}
              watchlistTickers={state.settings.watchlistTickers}
              quotesMode={quotesMode}
              quotesWarning={quotesWarning}
              loadingQuotes={loadingQuotes}
              onRefreshQuotes={() => void loadQuotes()}
              onUpdateTargetFixedIncome={(pct) =>
                updateSettings({ targetFixedIncomePct: pct })
              }
              onAddWatchlistTicker={addWatchlistTicker}
              onRemoveWatchlistTicker={removeWatchlistTicker}
              onAddAsset={addAsset}
              onBuyMoreAsset={buyMoreAsset}
              onUpdateThesis={updateAssetThesis}
              onDeleteAsset={deleteAsset}
              onOpenSettings={() => setActiveTab('settings')}
              openAssetModalTrigger={assetModalTrigger}
            />
          )}

          {activeTab === 'projections' && (
            <ProjectionsView
              macro={macro}
              currentPortfolioValue={
                portfolioMetrics.totalMarketValue + accountsSummary.totalBalance
              }
              currentMonthlySurplus={cashflow.investablePower}
              currentMonthlyExpenses={cashflow.totalExpense}
              syncFromDashboardTrigger={projectionsSyncTrigger}
            />
          )}

          {activeTab === 'academy' && (
            <AcademyView
              macro={macro}
              monthlyExpenses={cashflow.totalExpense}
              monthlySurplus={cashflow.investablePower}
              housingExpense={housingExpense}
              portfolioMetrics={portfolioMetrics}
              completedLessons={state.completedLessons}
              completedQuizzes={state.completedQuizzes}
              onToggleComplete={toggleLessonComplete}
              onCompleteQuiz={markQuizCompleted}
              onAskCopilot={handleAskCopilotFromAcademy}
            />
          )}

          {activeTab === 'copilot' && (
            <CopilotView
              history={state.chatHistory}
              onAppendMessages={appendChatMessages}
              onClearHistory={clearChatHistory}
              accounts={state.accounts}
              accountsSummary={accountsSummary}
              cashflow={cashflow}
              portfolio={portfolioMetrics}
              diversification={diversificationInsights}
              goals={state.goals}
              macro={macro}
              geminiApiKey={state.settings.geminiApiKey}
              serverGeminiConfigured={health.geminiConfigured}
              onOpenSettings={() => setActiveTab('settings')}
              prefilledPrompt={copilotPrefill}
              onConsumePrefilledPrompt={() => setCopilotPrefill(null)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              state={state}
              macro={macro}
              health={health}
              quotesMode={quotesMode}
              onUpdateSettings={updateSettings}
              onRefreshMacro={() => void loadMacro(true)}
              onRefreshQuotes={(tok) => void loadQuotes(tok)}
              onImportState={importState}
              onClearPersonalData={clearPersonalData}
              onLoadDemoData={loadDemoData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
