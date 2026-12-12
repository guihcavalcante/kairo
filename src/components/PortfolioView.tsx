import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type {
  AssetClass,
  DiversificationInsights,
  MarketQuote,
  PortfolioAsset,
  PortfolioMetrics,
} from '../types/finance';
import {
  calculateWeightedAveragePurchase,
  formatBRL,
  formatPercent,
  generateAutoTicker,
  isFixedIncomeClass,
} from '../utils/finance';

const ASSET_CLASSES: AssetClass[] = [
  'Caixa / Poupança',
  'Tesouro Direto',
  'CDB / Renda Fixa',
  'Ações',
  'FIIs',
  'ETFs',
];

interface PortfolioViewProps {
  metrics: PortfolioMetrics;
  diversification: DiversificationInsights;
  quotes: Record<string, MarketQuote>;
  unavailableTickers: string[];
  watchlistTickers: string[];
  quotesMode: 'authenticated' | 'public_fallback' | 'offline';
  quotesWarning: string | null;
  loadingQuotes: boolean;
  onRefreshQuotes: () => void;
  onUpdateTargetFixedIncome: (pct: number) => void;
  onAddWatchlistTicker: (ticker: string) => {
    ok: boolean;
    error?: string;
    alreadyExists?: boolean;
  };
  onRemoveWatchlistTicker: (ticker: string) => void;
  onAddAsset: (asset: Omit<PortfolioAsset, 'id' | 'updatedAt'>) => void;
  onBuyMoreAsset: (
    id: string,
    addedQty: number,
    purchasePrice: number
  ) => void;
  onUpdateThesis: (id: string, thesis: string) => void;
  onDeleteAsset: (id: string) => void;
  onOpenSettings: () => void;
  openAssetModalTrigger: number;
}

export function PortfolioView({
  metrics,
  diversification,
  quotes,
  unavailableTickers,
  watchlistTickers,
  quotesMode,
  quotesWarning,
  loadingQuotes,
  onRefreshQuotes,
  onUpdateTargetFixedIncome,
  onAddWatchlistTicker,
  onRemoveWatchlistTicker,
  onAddAsset,
  onBuyMoreAsset,
  onUpdateThesis,
  onDeleteAsset,
  onOpenSettings,
  openAssetModalTrigger,
}: PortfolioViewProps) {
  const [expandedAssetId, setExpandedAssetId] = useState<string | null>(
    metrics.enrichedAssets[0]?.id ?? null
  );
  const [editingThesisId, setEditingThesisId] = useState<string | null>(null);
  const [thesisDraft, setThesisDraft] = useState('');
  const [classFilter, setClassFilter] = useState<'all' | AssetClass>('all');

  // Buy More (Aportar + Preço Médio) modal state
  const [buyAssetId, setBuyAssetId] = useState<string | null>(null);
  const [buyQty, setBuyQty] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [buyError, setBuyError] = useState('');

  // Watchlist add state
  const [watchlistInput, setWatchlistInput] = useState('');
  const [watchlistError, setWatchlistError] = useState('');

  // New Asset Modal
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [lastTrigger, setLastTrigger] = useState(openAssetModalTrigger);
  if (openAssetModalTrigger !== lastTrigger) {
    setLastTrigger(openAssetModalTrigger);
    setAssetModalOpen(true);
  }

  const [ticker, setTicker] = useState('');
  const [name, setName] = useState('');
  const [assetClass, setAssetClass] = useState<AssetClass>('Ações');
  const [quantity, setQuantity] = useState('');
  const [averagePrice, setAveragePrice] = useState('');
  const [manualPrice, setManualPrice] = useState('');
  const [thesis, setThesis] = useState('');
  const [formError, setFormError] = useState('');

  // Unified radar rows: watchlist tickers first, plus any live quotes returned
  const radarSymbols = Array.from(
    new Set([...watchlistTickers, ...Object.keys(quotes)])
  );

  const visibleAssets = metrics.enrichedAssets.filter((a) =>
    classFilter === 'all' ? true : a.assetClass === classFilter
  );

  const handleStartEditThesis = (id: string, currentThesis: string) => {
    setExpandedAssetId(id);
    setEditingThesisId(id);
    setThesisDraft(currentThesis);
  };

  const handleSaveThesis = (id: string) => {
    const trimmed = thesisDraft.trim();
    if (!trimmed) return;
    onUpdateThesis(id, trimmed);
    setEditingThesisId(null);
  };

  const activeBuyAsset = buyAssetId
    ? metrics.enrichedAssets.find((a) => a.id === buyAssetId) ?? null
    : null;

  const handleOpenBuyModal = (assetId: string, suggestedPrice: number) => {
    setBuyAssetId(assetId);
    setBuyQty('');
    setBuyPrice(suggestedPrice > 0 ? String(Number(suggestedPrice.toFixed(2))) : '');
    setBuyError('');
  };

  const handleBuySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBuyAsset) return;
    const qtyNum = Number(buyQty.replace(',', '.'));
    const priceNum = Number(buyPrice.replace(',', '.'));

    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setBuyError('Informe uma quantidade comprada maior que zero.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setBuyError('Informe um preço unitário pago válido.');
      return;
    }

    onBuyMoreAsset(activeBuyAsset.id, qtyNum, priceNum);
    setBuyAssetId(null);
    setBuyQty('');
    setBuyPrice('');
    setBuyError('');
  };

  const buyPreview = (() => {
    if (!activeBuyAsset) return null;
    const q = Number(buyQty.replace(',', '.'));
    const p = Number(buyPrice.replace(',', '.'));
    if (!Number.isFinite(q) || q <= 0 || !Number.isFinite(p) || p <= 0) {
      return null;
    }
    return {
      orderTotal: q * p,
      ...calculateWeightedAveragePurchase(
        activeBuyAsset.quantity,
        activeBuyAsset.averagePrice,
        q,
        p
      ),
    };
  })();

  const handleWatchlistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddWatchlistTicker(watchlistInput);
    if (!res.ok) {
      setWatchlistError(res.error ?? 'Ticker inválido.');
      return;
    }
    setWatchlistInput('');
    setWatchlistError('');
  };

  const isSimpleFixedIncome = isFixedIncomeClass(assetClass);

  const handleAssetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanThesis = thesis.trim();

    if (isSimpleFixedIncome) {
      const appliedNum = Number(averagePrice.replace(',', '.'));
      const currentNum = manualPrice.trim()
        ? Number(manualPrice.replace(',', '.'))
        : appliedNum;

      if (!cleanName) {
        setFormError('Informe o nome do investimento ou reserva.');
        return;
      }
      if (!Number.isFinite(appliedNum) || appliedNum <= 0) {
        setFormError('Informe um valor aplicado maior que zero.');
        return;
      }
      if (!Number.isFinite(currentNum) || currentNum < 0) {
        setFormError('Informe um saldo atual válido.');
        return;
      }

      onAddAsset({
        ticker: generateAutoTicker(cleanName, assetClass),
        name: cleanName,
        assetClass,
        quantity: 1,
        averagePrice: appliedNum,
        manualPrice: currentNum > 0 ? currentNum : appliedNum,
        thesis:
          cleanThesis ||
          `Posição de liquidez e renda fixa registrada em ${assetClass}.`,
      });
    } else {
      const cleanTicker = ticker.trim().toUpperCase();
      const qtyNum = Number(quantity.replace(',', '.'));
      const avgNum = Number(averagePrice.replace(',', '.'));
      const manualNum = manualPrice.trim()
        ? Number(manualPrice.replace(',', '.'))
        : undefined;

      if (!cleanTicker) {
        setFormError(
          'Informe o código ou ticker do ativo (ex.: PETR4, BOVA11).'
        );
        return;
      }
      if (!cleanName) {
        setFormError('Informe o nome do ativo.');
        return;
      }
      if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
        setFormError('Informe uma quantidade maior que zero.');
        return;
      }
      if (!Number.isFinite(avgNum) || avgNum <= 0) {
        setFormError('Informe um preço médio válido.');
        return;
      }
      if (!cleanThesis) {
        setFormError(
          'Registre a tese de investimento ("Por que escolhi este ativo?").'
        );
        return;
      }

      onAddAsset({
        ticker: cleanTicker,
        name: cleanName,
        assetClass,
        quantity: qtyNum,
        averagePrice: avgNum,
        manualPrice:
          manualNum && Number.isFinite(manualNum) && manualNum > 0
            ? manualNum
            : avgNum,
        thesis: cleanThesis,
      });
    }

    setTicker('');
    setName('');
    setQuantity('');
    setAveragePrice('');
    setManualPrice('');
    setThesis('');
    setFormError('');
    setAssetModalOpen(false);
  };

  return (
    <div className="space-y-8">
      {/* Portfolio KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#111114] border border-[#232329] p-5">
          <div className="text-xs font-medium text-zinc-400">
            Valor de mercado da carteira
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#F4F4F5]">
            {formatBRL(metrics.totalMarketValue)}
          </div>
          <div className="mt-2 text-xs text-zinc-500 tabular-nums">
            Custo aplicado: {formatBRL(metrics.totalCost)}
          </div>
        </div>

        <div className="rounded-xl bg-[#111114] border border-[#232329] p-5">
          <div className="text-xs font-medium text-zinc-400">
            Resultado acumulado
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              metrics.totalGainValue >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {metrics.totalGainValue >= 0 ? '+' : ''}
            {formatBRL(metrics.totalGainValue)}
          </div>
          <div className="mt-2 text-xs text-zinc-500 tabular-nums">
            Rentabilidade total:{' '}
            <span
              className={
                metrics.totalGainPercent >= 0
                  ? 'text-emerald-400'
                  : 'text-rose-400'
              }
            >
              {formatPercent(metrics.totalGainPercent, true)}
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-[#111114] border border-[#232329] p-5">
          <div className="text-xs font-medium text-zinc-400">
            Diversificação e teses
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#F4F4F5]">
            {metrics.enrichedAssets.length}{' '}
            <span className="text-sm font-sans font-normal text-zinc-400">
              ativos em {metrics.allocationByClass.length} classes
            </span>
          </div>
          <div className="mt-2 text-xs text-zinc-500">
            {metrics.enrichedAssets.filter((a) => a.isLiveQuote).length} com
            cotação ao vivo via brapi.dev
          </div>
        </div>
      </section>

      {/* V2 Upgrade: Actual vs Target Allocation (RF vs RV) + Diversification Insights */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 min-w-0 rounded-xl bg-[#111114] border border-[#232329] p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#232329]">
              <div>
                <h2 className="text-base font-semibold text-[#F4F4F5]">
                  Alocação atual vs. alocação alvo
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Equilíbrio estratégico entre Renda Fixa e Renda Variável
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-violet-300">
                Meta: {diversification.targetFixedIncomePct}% RF ·{' '}
                {diversification.targetVariableIncomePct}% RV
              </span>
            </div>

            <div className="mt-5 space-y-5">
              {/* Renda Fixa Bar */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-200">
                    Renda Fixa &amp; Liquidez (Caixa + Tesouro + CDB)
                  </span>
                  <span className="font-mono tabular-nums text-zinc-300">
                    Atual {diversification.fixedIncomePct.toFixed(1).replace('.', ',')}% · Alvo{' '}
                    {diversification.targetFixedIncomePct}%
                  </span>
                </div>
                <div className="mt-2 relative h-2.5 w-full rounded-full bg-[#1C1C22] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-violet-500 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, diversification.fixedIncomePct)}%`,
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 w-0.5 bg-zinc-100"
                    style={{
                      left: `${Math.min(99, diversification.targetFixedIncomePct)}%`,
                    }}
                  />
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-zinc-500">
                  {formatBRL(diversification.fixedIncomeValue)}
                </div>
              </div>

              {/* Renda Variável Bar */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-200">
                    Renda Variável (Ações + FIIs + ETFs)
                  </span>
                  <span className="font-mono tabular-nums text-zinc-300">
                    Atual {diversification.variableIncomePct.toFixed(1).replace('.', ',')}% · Alvo{' '}
                    {diversification.targetVariableIncomePct}%
                  </span>
                </div>
                <div className="mt-2 relative h-2.5 w-full rounded-full bg-[#1C1C22] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, diversification.variableIncomePct)}%`,
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 w-0.5 bg-zinc-100"
                    style={{
                      left: `${Math.min(99, diversification.targetVariableIncomePct)}%`,
                    }}
                  />
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-zinc-500">
                  {formatBRL(diversification.variableIncomeValue)}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Target Slider + Rebalance Guidance */}
          <div className="mt-6 pt-4 border-t border-[#232329] space-y-3">
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="target-rf-slider"
                className="text-xs font-medium text-zinc-300"
              >
                Ajustar meta de Renda Fixa
              </label>
              <span className="font-mono text-xs tabular-nums text-zinc-200">
                {diversification.targetFixedIncomePct}% RF /{' '}
                {diversification.targetVariableIncomePct}% RV
              </span>
            </div>
            <input
              id="target-rf-slider"
              type="range"
              min={10}
              max={90}
              step={5}
              value={diversification.targetFixedIncomePct}
              onChange={(e) =>
                onUpdateTargetFixedIncome(Number(e.target.value))
              }
              className="w-full"
            />
            <p className="text-xs text-zinc-400">
              {diversification.rebalanceAction === 'equilibrado' ? (
                <span className="text-emerald-400">
                  Carteira equilibrada dentro da margem de ±2% da sua alocação
                  alvo.
                </span>
              ) : diversification.rebalanceAction === 'aportar_rf' ? (
                <>
                  Rebalanceamento via novos aportes: priorize{' '}
                  <span className="font-mono text-zinc-100 tabular-nums">
                    {formatBRL(diversification.rebalanceGapBRL)}
                  </span>{' '}
                  em <span className="text-violet-300">Renda Fixa</span> (
                  {diversification.rebalanceGapPct.toFixed(1).replace('.', ',')} p.p. abaixo do
                  alvo).
                </>
              ) : (
                <>
                  Rebalanceamento via novos aportes: priorize{' '}
                  <span className="font-mono text-zinc-100 tabular-nums">
                    {formatBRL(diversification.rebalanceGapBRL)}
                  </span>{' '}
                  em <span className="text-emerald-400">Renda Variável</span> (
                  {diversification.rebalanceGapPct.toFixed(1).replace('.', ',')} p.p. abaixo do
                  alvo).
                </>
              )}
            </p>
          </div>
        </div>

        {/* Diversification Quick Insights */}
        <div className="xl:col-span-5 rounded-xl bg-[#111114] border border-[#232329] p-6 flex flex-col">
          <div className="pb-4 border-b border-[#232329]">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Insights rápidos de diversificação
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Diagnóstico automático sobre risco, classes e disciplina
            </p>
          </div>

          <div className="divide-y divide-[#232329] flex-1 flex flex-col justify-center">
            <div className="py-4 first:pt-4">
              <div className="flex items-start gap-2.5">
                {diversification.hasConcentrationRisk ? (
                  <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-100">
                    {diversification.hasConcentrationRisk
                      ? `Concentração elevada em ${diversification.topHoldingTicker}`
                      : 'Risco individual sob controle'}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                    {diversification.topHoldingTicker
                      ? diversification.hasConcentrationRisk
                        ? `${diversification.topHoldingTicker} representa ${diversification.topHoldingWeightPct.toFixed(1).replace('.', ',')}% da carteira (acima do teto prudencial de 25% por ativo de Renda Variável).`
                        : `Maior posição atual: ${diversification.topHoldingTicker} com ${diversification.topHoldingWeightPct.toFixed(1).replace('.', ',')}% do patrimônio investido.`
                      : 'Cadastre seus ativos para avaliar a concentração por emissor.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="py-4">
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 mt-0.5 ${
                    diversification.classesCoveredCount >= 3
                      ? 'text-emerald-400'
                      : 'text-zinc-500'
                  }`}
                />
                <div>
                  <div className="text-xs font-medium text-zinc-100">
                    Cobertura de classes: {diversification.classesCoveredCount}{' '}
                    de {ASSET_CLASSES.length}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                    {diversification.classesCoveredCount >= 4
                      ? 'Boa descorrelação combinando liquidez, proteção contra inflação e geração de renda.'
                      : 'Considere combinar Renda Fixa com ETFs ou FIIs para reduzir a volatilidade global.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="py-4 last:pb-0">
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 mt-0.5 ${
                    diversification.documentedThesesCount ===
                      metrics.enrichedAssets.length &&
                    metrics.enrichedAssets.length > 0
                      ? 'text-violet-400'
                      : 'text-zinc-500'
                  }`}
                />
                <div>
                  <div className="text-xs font-medium text-zinc-100">
                    Teses registradas: {diversification.documentedThesesCount}/
                    {metrics.enrichedAssets.length}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                    Registrar por que cada ativo entrou na carteira protege você
                    de decisões impulsivas em dias de queda.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Allocation Donut + Live B3 Watchlist Radar */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Allocation Donut */}
        <div className="xl:col-span-5 rounded-xl bg-[#111114] border border-[#232329] p-6 flex flex-col">
          <div className="pb-4 border-b border-[#232329]">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Divisão percentual da carteira
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Exposição real por classe de ativo
            </p>
          </div>

          {metrics.allocationByClass.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <p className="text-sm text-zinc-400">
                Adicione ativos para visualizar sua alocação.
              </p>
              <button
                type="button"
                onClick={() => setAssetModalOpen(true)}
                className="mt-3 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
              >
                Registrar primeiro ativo
              </button>
            </div>
          ) : (
            <div className="mt-4 flex flex-col items-center gap-5 flex-1">
              <div className="h-[180px] w-full max-w-[220px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={metrics.allocationByClass}
                      dataKey="value"
                      nameKey="assetClass"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {metrics.allocationByClass.map((entry) => (
                        <Cell key={entry.assetClass} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#17171C',
                        border: '1px solid #32323B',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#F4F4F5',
                      }}
                      formatter={(val) => [
                        formatBRL(Number(val ?? 0)),
                        'Alocado',
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="w-full divide-y divide-[#232329]">
                {metrics.allocationByClass.map((item) => (
                  <div
                    key={item.assetClass}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-zinc-200 truncate">
                        {item.assetClass}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                      <span className="text-zinc-100 font-medium">
                        {item.percentage.toLocaleString('pt-BR', {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}
                        %
                      </span>
                      <span className="text-zinc-400">
                        {formatBRL(item.value)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Live B3 Radar & Interactive Watchlist */}
        <div className="xl:col-span-7 rounded-xl bg-[#111114] border border-[#232329] p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#232329]">
            <div>
              <h2 className="text-base font-semibold text-[#F4F4F5]">
                Radar B3 & Watchlist ao vivo
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Dados via brapi.dev ·{' '}
                {quotesMode === 'authenticated'
                  ? 'Token pessoal ativo'
                  : quotesMode === 'public_fallback'
                    ? 'Modo público (PETR4, VALE3, ITUB4, MGLU3)'
                    : 'Modo offline'}
              </p>
            </div>
            <button
              type="button"
              onClick={onRefreshQuotes}
              disabled={loadingQuotes}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#32323B] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#191920] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingQuotes ? 'animate-spin' : ''}`}
              />
              <span>{loadingQuotes ? 'Atualizando...' : 'Atualizar B3'}</span>
            </button>
          </div>

          {/* Add to Watchlist Bar */}
          <form
            onSubmit={handleWatchlistSubmit}
            className="mt-4 flex flex-wrap items-center gap-2"
          >
            <label htmlFor="watchlist-ticker-input" className="sr-only">
              Adicionar ticker B3 à watchlist
            </label>
            <input
              id="watchlist-ticker-input"
              type="text"
              value={watchlistInput}
              onChange={(e) => {
                setWatchlistInput(e.target.value.toUpperCase());
                if (watchlistError) setWatchlistError('');
              }}
              placeholder="Adicionar ticker favorito (ex.: WEGE3, BOVA11, MXRF11)..."
              maxLength={7}
              className="flex-1 min-w-[200px] rounded-lg bg-[#09090B] border border-[#2A2A32] px-3 py-1.5 font-mono text-xs uppercase text-zinc-100 placeholder:normal-case placeholder:font-sans placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B1B22] border border-[#32323B] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#23232C] transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Seguir ativo</span>
            </button>
          </form>
          {watchlistError && (
            <p role="alert" className="mt-1.5 text-xs text-rose-400">
              {watchlistError}
            </p>
          )}

          {quotesWarning && (
            <div className="mt-4 flex items-start justify-between gap-3 rounded-lg bg-[#16161C] border border-[#2A2A34] px-3.5 py-2.5 text-xs text-zinc-300">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{quotesWarning}</span>
              </div>
              {quotesMode !== 'authenticated' && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="text-violet-400 hover:text-violet-300 font-medium whitespace-nowrap shrink-0"
                >
                  Configurar token
                </button>
              )}
            </div>
          )}

          {loadingQuotes && radarSymbols.length === 0 ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className="h-11 rounded-lg bg-[#18181E] animate-pulse"
                />
              ))}
            </div>
          ) : radarSymbols.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-10 text-xs text-zinc-400">
              Adicione tickers favoritos acima para acompanhar a B3 em tempo
              real.
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#232329] text-xs text-zinc-500">
                    <th className="py-2.5 pr-3 font-medium">Ticker</th>
                    <th className="py-2.5 px-3 font-medium">Ativo</th>
                    <th className="py-2.5 px-3 text-right font-medium">
                      Preço
                    </th>
                    <th className="py-2.5 px-3 text-right font-medium">
                      Variação dia
                    </th>
                    <th className="py-2.5 pl-2 text-right font-medium">
                      <span className="sr-only">Remover</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1D1D23] text-xs">
                  {radarSymbols.map((symbol) => {
                    const q = quotes[symbol];
                    const isWatchlistItem = watchlistTickers.includes(symbol);
                    const isUnavailable = unavailableTickers.includes(symbol);

                    if (!q) {
                      return (
                        <tr
                          key={symbol}
                          className="hover:bg-[#15151A] transition-colors"
                        >
                          <td className="py-3 pr-3 font-mono font-semibold text-zinc-200">
                            {symbol}
                          </td>
                          <td
                            colSpan={3}
                            className="py-3 px-3 text-zinc-500"
                          >
                            {quotesMode !== 'authenticated' ? (
                              <span>
                                Cotação ao vivo requer token gratuito brapi.dev{' '}
                                <button
                                  type="button"
                                  onClick={onOpenSettings}
                                  className="text-violet-400 hover:underline ml-1"
                                >
                                  Configurar
                                </button>
                              </span>
                            ) : isUnavailable ? (
                              'Ticker indisponível na brapi.dev no momento'
                            ) : (
                              'Aguardando atualização...'
                            )}
                          </td>
                          <td className="py-3 pl-2 text-right">
                            {isWatchlistItem && (
                              <button
                                type="button"
                                onClick={() => onRemoveWatchlistTicker(symbol)}
                                aria-label={`Remover ${symbol} da watchlist`}
                                className="rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 transition-colors"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    }

                    const isUp = q.regularMarketChangePercent >= 0;
                    return (
                      <tr
                        key={q.symbol}
                        className="hover:bg-[#15151A] transition-colors"
                      >
                        <td className="py-3 pr-3 font-mono font-semibold text-zinc-100">
                          {q.symbol}
                        </td>
                        <td className="py-3 px-3 text-zinc-400 max-w-[170px] truncate">
                          {q.shortName}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-medium tabular-nums text-zinc-100 whitespace-nowrap">
                          {formatBRL(q.regularMarketPrice)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                            isUp ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          <span className="inline-flex items-center justify-end gap-1">
                            {isUp ? (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowDownRight className="h-3.5 w-3.5" />
                            )}
                            {formatPercent(q.regularMarketChangePercent, true)}
                          </span>
                        </td>
                        <td className="py-3 pl-2 text-right">
                          {isWatchlistItem ? (
                            <button
                              type="button"
                              onClick={() => onRemoveWatchlistTicker(q.symbol)}
                              aria-label={`Remover ${q.symbol} da watchlist`}
                              className="rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 transition-colors"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Portfolio Holdings & Investment Theses */}
      <section className="rounded-xl bg-[#111114] border border-[#232329]">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 p-6 border-b border-[#232329]">
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Meus ativos e diário de teses
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Clique em qualquer posição para consultar ou revisar a tese de
              investimento
            </p>
          </div>

          {/* Class filter tabs */}
          <div
            role="group"
            aria-label="Filtrar carteira por classe de ativo"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[#09090B] border border-[#232329] p-1"
          >
            <button
              type="button"
              onClick={() => setClassFilter('all')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                classFilter === 'all'
                  ? 'bg-[#1D1D24] text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Todas
            </button>
            {ASSET_CLASSES.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setClassFilter(cls)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  classFilter === cls
                    ? 'bg-[#1D1D24] text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>
        </div>

        {visibleAssets.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-zinc-400">
              {metrics.enrichedAssets.length === 0
                ? 'Sua carteira ainda não possui posições registradas.'
                : 'Nenhum ativo encontrado nesta classe.'}
            </p>
            {metrics.enrichedAssets.length === 0 && (
              <button
                type="button"
                onClick={() => setAssetModalOpen(true)}
                className="mt-3 rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
              >
                Registrar primeiro ativo
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#1F1F26]">
            {visibleAssets.map((asset) => {
              const isExpanded = expandedAssetId === asset.id;
              const isEditing = editingThesisId === asset.id;
              const isProfit = asset.gainValue >= 0;

              return (
                <div key={asset.id} className="transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 hover:bg-[#15151A]">
                    {/* Left: Ticker, Name, Class */}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedAssetId(isExpanded ? null : asset.id)
                      }
                      aria-expanded={isExpanded}
                      className="flex items-center gap-3 text-left min-w-[200px] flex-1 focus-visible:outline-2 focus-visible:outline-violet-500 rounded-md"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-zinc-500 shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-zinc-500 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-zinc-100">
                            {asset.ticker}
                          </span>
                          <span className="text-xs text-zinc-400 truncate">
                            {asset.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-500">
                          {isFixedIncomeClass(asset.assetClass) &&
                          asset.quantity === 1 ? (
                            <>
                              {asset.assetClass} · Aplicado{' '}
                              <span className="font-mono tabular-nums">
                                {formatBRL(asset.averagePrice)}
                              </span>
                            </>
                          ) : (
                            <>
                              {asset.assetClass} · {asset.quantity} un. · PM{' '}
                              <span className="font-mono tabular-nums">
                                {formatBRL(asset.averagePrice)}
                              </span>
                              {asset.isLiveQuote && ' · B3 ao vivo'}
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    {/* Right: Metrics & Actions */}
                    <div className="flex items-center gap-6 ml-auto">
                      <div className="text-right hidden sm:block">
                        <div className="text-[11px] text-zinc-500">
                          Preço atual
                        </div>
                        <div className="font-mono text-xs tabular-nums text-zinc-200">
                          {formatBRL(asset.currentPrice)}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="font-mono text-sm font-semibold tabular-nums text-zinc-100">
                          {formatBRL(asset.marketValue)}
                        </div>
                        <div
                          className={`font-mono text-xs tabular-nums ${
                            isProfit ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {formatPercent(asset.gainPercent, true)} ·{' '}
                          {asset.weightPercent.toFixed(1)}%
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenBuyModal(asset.id, asset.currentPrice)
                          }
                          aria-label={`Registrar novo aporte em ${asset.ticker}`}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-violet-300 hover:bg-violet-500/15 transition-colors whitespace-nowrap"
                        >
                          + Aportar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleStartEditThesis(asset.id, asset.thesis)
                          }
                          aria-label={`Editar tese de ${asset.ticker}`}
                          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAsset(asset.id)}
                          aria-label={`Remover ativo ${asset.ticker}`}
                          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Thesis Drawer */}
                  {isExpanded && (
                    <div className="bg-[#0D0D11] px-6 py-4 border-t border-[#1D1D24]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-zinc-400">
                          Por que escolhi {asset.ticker}?
                        </span>
                        <span className="font-mono text-[11px] text-zinc-500">
                          Atualizado em{' '}
                          {asset.updatedAt.split('-').reverse().join('/')}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="mt-2.5 space-y-2.5">
                          <label
                            htmlFor={`thesis-edit-${asset.id}`}
                            className="sr-only"
                          >
                            Editar tese de {asset.ticker}
                          </label>
                          <textarea
                            id={`thesis-edit-${asset.id}`}
                            rows={3}
                            value={thesisDraft}
                            onChange={(e) => setThesisDraft(e.target.value)}
                            className="w-full rounded-lg bg-[#09090B] border border-[#32323B] p-3 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingThesisId(null)}
                              className="rounded-md px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveThesis(asset.id)}
                              className="rounded-md bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
                            >
                              Salvar tese
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1.5 text-sm leading-relaxed text-zinc-300 max-w-3xl">
                          {asset.thesis}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal: Novo Ativo */}
      {assetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-asset-title"
        >
          <div className="w-full max-w-lg rounded-xl bg-[#111114] border border-[#2C2C35] p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#232329]">
              <h3
                id="modal-asset-title"
                className="text-base font-semibold text-[#F4F4F5]"
              >
                Registrar novo ativo na carteira
              </h3>
              <button
                type="button"
                onClick={() => setAssetModalOpen(false)}
                aria-label="Fechar modal de ativo"
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAssetSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="asset-class-input"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Classe do ativo
                </label>
                <select
                  id="asset-class-input"
                  value={assetClass}
                  onChange={(e) => {
                    setAssetClass(e.target.value as AssetClass);
                    if (formError) setFormError('');
                  }}
                  className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                >
                  {ASSET_CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {isSimpleFixedIncome ? (
                <>
                  <div>
                    <label
                      htmlFor="asset-name-input"
                      className="block text-xs font-medium text-zinc-300"
                    >
                      Nome do investimento
                    </label>
                    <input
                      id="asset-name-input"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={
                        assetClass === 'Caixa / Poupança'
                          ? 'Ex.: Poupança Banco do Brasil, Cofrinho Mercado Pago'
                          : assetClass === 'Tesouro Direto'
                            ? 'Ex.: Tesouro Selic 2029, Tesouro IPCA+ 2035'
                            : 'Ex.: CDB Liquidez 110% CDI, LCI Banco Inter'
                      }
                      className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="asset-avg-input"
                        className="block text-xs font-medium text-zinc-300"
                      >
                        Valor aplicado (R$)
                      </label>
                      <input
                        id="asset-avg-input"
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={averagePrice}
                        onChange={(e) => setAveragePrice(e.target.value)}
                        placeholder="2500,00"
                        className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="asset-manual-input"
                        className="block text-xs font-medium text-zinc-300"
                      >
                        Saldo atual (R$)
                      </label>
                      <input
                        id="asset-manual-input"
                        type="number"
                        step="0.01"
                        min="0"
                        value={manualPrice}
                        onChange={(e) => setManualPrice(e.target.value)}
                        placeholder="Igual ao aplicado se vazio"
                        className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="asset-ticker-input"
                        className="block text-xs font-medium text-zinc-300"
                      >
                        Ticker / Código
                      </label>
                      <input
                        id="asset-ticker-input"
                        type="text"
                        value={ticker}
                        onChange={(e) => setTicker(e.target.value)}
                        placeholder="Ex.: WEGE3, BOVA11, HGLG11"
                        className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm uppercase text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="asset-name-input"
                        className="block text-xs font-medium text-zinc-300"
                      >
                        Nome do ativo
                      </label>
                      <input
                        id="asset-name-input"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ex.: WEG ON, iShares Ibovespa"
                        className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor="asset-qty-input"
                        className="block text-xs font-medium text-zinc-300"
                      >
                        Quantidade
                      </label>
                      <input
                        id="asset-qty-input"
                        type="number"
                        step="any"
                        min="0.0001"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        placeholder="100"
                        className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="asset-avg-input"
                        className="block text-xs font-medium text-zinc-300"
                      >
                        Preço médio (R$)
                      </label>
                      <input
                        id="asset-avg-input"
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={averagePrice}
                        onChange={(e) => setAveragePrice(e.target.value)}
                        placeholder="35,00"
                        className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="asset-manual-input"
                        className="block text-xs font-medium text-zinc-300"
                      >
                        Preço ref. (opcional)
                      </label>
                      <input
                        id="asset-manual-input"
                        type="number"
                        step="0.01"
                        min="0"
                        value={manualPrice}
                        onChange={(e) => setManualPrice(e.target.value)}
                        placeholder="Auto B3"
                        className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="asset-thesis-input"
                  className="block text-xs font-medium text-zinc-300"
                >
                  {isSimpleFixedIncome
                    ? 'Objetivo / observação (opcional)'
                    : 'Tese de investimento (Por que escolhi este ativo?)'}
                </label>
                <textarea
                  id="asset-thesis-input"
                  rows={3}
                  value={thesis}
                  onChange={(e) => setThesis(e.target.value)}
                  placeholder={
                    isSimpleFixedIncome
                      ? 'Ex.: Reserva de liquidez imediata ou objetivo para 2028...'
                      : 'Descreva o papel deste ativo na carteira, vantagens competitivas e horizonte de tempo...'
                  }
                  className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] p-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                />
              </div>

              {formError && (
                <p role="alert" className="text-xs text-rose-400">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssetModalOpen(false)}
                  className="rounded-lg px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
                >
                  Adicionar ativo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Registrar Novo Aporte (Recalcula Preço Médio Ponderado) */}
      {activeBuyAsset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-buy-title"
        >
          <div className="w-full max-w-md rounded-xl bg-[#111114] border border-[#2C2C35] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#232329]">
              <div>
                <h3
                  id="modal-buy-title"
                  className="text-base font-semibold text-[#F4F4F5]"
                >
                  Registrar aporte · {activeBuyAsset.ticker}
                </h3>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {activeBuyAsset.name} · {activeBuyAsset.assetClass}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBuyAssetId(null)}
                aria-label="Fechar modal de aporte"
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-[#0B0B0E] border border-[#232329] p-3.5 text-xs">
              <div>
                <div className="text-zinc-500">Quantidade atual</div>
                <div className="mt-0.5 font-mono font-semibold tabular-nums text-zinc-200">
                  {activeBuyAsset.quantity} un.
                </div>
              </div>
              <div>
                <div className="text-zinc-500">Preço médio atual</div>
                <div className="mt-0.5 font-mono font-semibold tabular-nums text-zinc-200">
                  {formatBRL(activeBuyAsset.averagePrice)}
                </div>
              </div>
            </div>

            <form onSubmit={handleBuySubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="buy-qty-input"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Quantidade comprada
                  </label>
                  <input
                    id="buy-qty-input"
                    type="number"
                    step="any"
                    min="0.0001"
                    value={buyQty}
                    onChange={(e) => setBuyQty(e.target.value)}
                    placeholder="Ex.: 50"
                    className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="buy-price-input"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Preço pago (R$)
                  </label>
                  <input
                    id="buy-price-input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={buyPrice}
                    onChange={(e) => setBuyPrice(e.target.value)}
                    placeholder="35,00"
                    className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>

              {buyPreview && (
                <div className="rounded-lg bg-[#0D1014] border border-violet-500/30 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span>Valor deste aporte</span>
                    <span className="font-mono tabular-nums text-zinc-200">
                      {formatBRL(buyPreview.orderTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-zinc-300">
                    <span>Nova quantidade total</span>
                    <span className="font-mono font-semibold tabular-nums text-zinc-100">
                      {buyPreview.quantity} un.
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-zinc-300">
                    <span>Novo Preço Médio ponderado</span>
                    <span className="font-mono font-semibold tabular-nums text-violet-300">
                      {formatBRL(buyPreview.averagePrice)}
                    </span>
                  </div>
                </div>
              )}

              {buyError && (
                <p role="alert" className="text-xs text-rose-400">
                  {buyError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBuyAssetId(null)}
                  className="rounded-lg px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
                >
                  Confirmar aporte
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
