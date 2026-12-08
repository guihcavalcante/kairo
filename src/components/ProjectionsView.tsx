import { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Sliders } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MacroIndicators } from '../types/finance';
import {
  calculateCompoundProjection,
  formatBRL,
  formatCompactBRL,
  formatPercent,
} from '../utils/finance';

type RatePreset = 'cdi_100' | 'cdi_110' | 'ipca_6' | 'custom';

interface ProjectionsViewProps {
  macro: MacroIndicators;
  currentPortfolioValue: number;
  currentMonthlySurplus: number;
  currentMonthlyExpenses: number;
  syncFromDashboardTrigger: number;
}

export function ProjectionsView({
  macro,
  currentPortfolioValue,
  currentMonthlySurplus,
  currentMonthlyExpenses,
  syncFromDashboardTrigger,
}: ProjectionsViewProps) {
  const [initialAmount, setInitialAmount] = useState<number>(() =>
    Math.round(Math.max(0, currentPortfolioValue))
  );
  const [monthlyContribution, setMonthlyContribution] = useState<number>(() =>
    Math.round(
      Math.max(0, currentMonthlySurplus > 0 ? currentMonthlySurplus : 1500)
    )
  );
  const [years, setYears] = useState<number>(15);
  const [ratePreset, setRatePreset] = useState<RatePreset>('cdi_100');
  const [customRatePct, setCustomRatePct] = useState<number>(12.5);
  const [adjustForInflation, setAdjustForInflation] = useState<boolean>(false);
  const [targetPassiveIncome, setTargetPassiveIncome] = useState<number>(() =>
    Math.round(
      Math.max(1500, currentMonthlyExpenses > 0 ? currentMonthlyExpenses : 5000)
    )
  );
  const [syncNotice, setSyncNotice] = useState<string | null>(() =>
    syncFromDashboardTrigger > 0
      ? `Parâmetros sincronizados com o Dashboard: carteira ${formatBRL(
          Math.round(Math.max(0, currentPortfolioValue))
        )} + Poder de Aporte de ${formatBRL(
          Math.round(
            Math.max(0, currentMonthlySurplus > 0 ? currentMonthlySurplus : 1500)
          )
        )}/mês.`
      : null
  );
  const [lastSyncTrigger, setLastSyncTrigger] = useState<number>(
    syncFromDashboardTrigger
  );

  if (syncFromDashboardTrigger !== lastSyncTrigger) {
    setLastSyncTrigger(syncFromDashboardTrigger);
    const nextInitial = Math.round(Math.max(0, currentPortfolioValue));
    const nextMonthly = Math.round(
      Math.max(0, currentMonthlySurplus > 0 ? currentMonthlySurplus : 1500)
    );
    const nextTarget = Math.round(
      Math.max(1500, currentMonthlyExpenses > 0 ? currentMonthlyExpenses : 5000)
    );
    setInitialAmount(nextInitial);
    setMonthlyContribution(nextMonthly);
    setTargetPassiveIncome(nextTarget);
    setSyncNotice(
      `Parâmetros sincronizados com o Dashboard: carteira ${formatBRL(nextInitial)} + Poder de Aporte de ${formatBRL(nextMonthly)}/mês.`
    );
  }

  const annualNominalRatePct = useMemo(() => {
    switch (ratePreset) {
      case 'cdi_100':
        return macro.cdiAnnual;
      case 'cdi_110':
        return Number((macro.cdiAnnual * 1.1).toFixed(2));
      case 'ipca_6':
        return Number((macro.ipcaAnnualEstimate + 6).toFixed(2));
      case 'custom':
        return customRatePct;
    }
  }, [ratePreset, macro.cdiAnnual, macro.ipcaAnnualEstimate, customRatePct]);

  const result = useMemo(
    () =>
      calculateCompoundProjection({
        initialAmount,
        monthlyContribution,
        years,
        annualNominalRatePct,
        annualInflationPct: macro.ipcaAnnualEstimate,
        adjustForInflation,
        targetMonthlyPassiveIncome: targetPassiveIncome,
      }),
    [
      initialAmount,
      monthlyContribution,
      years,
      annualNominalRatePct,
      macro.ipcaAnnualEstimate,
      adjustForInflation,
      targetPassiveIncome,
    ]
  );

  const handleSyncFromUserData = () => {
    const nextInitial = Math.round(Math.max(0, currentPortfolioValue));
    const nextMonthly = Math.round(
      Math.max(0, currentMonthlySurplus > 0 ? currentMonthlySurplus : 1500)
    );
    const nextTarget = Math.round(
      Math.max(1500, currentMonthlyExpenses > 0 ? currentMonthlyExpenses : 5000)
    );
    setInitialAmount(nextInitial);
    setMonthlyContribution(nextMonthly);
    setTargetPassiveIncome(nextTarget);
    setSyncNotice(
      `Parâmetros atualizados com seu Poder de Aporte atual (${formatBRL(nextMonthly)}/mês).`
    );
  };

  const interestSharePct =
    result.finalTotal > 0 ? (result.totalInterest / result.finalTotal) * 100 : 0;

  return (
    <div className="space-y-8">
      {syncNotice && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#111114] border border-emerald-500/30 px-4 py-3 text-xs text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{syncNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            className="text-zinc-400 hover:text-zinc-100 whitespace-nowrap"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Top 4 Output Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#111114] border border-[#232329] p-5 min-w-0">
          <div className="text-xs font-medium text-zinc-400">
            Patrimônio projetado ({years} {years === 1 ? 'ano' : 'anos'})
          </div>
          <div className="mt-2 font-mono text-xl 2xl:text-2xl font-semibold tabular-nums text-[#F4F4F5] whitespace-nowrap">
            {formatBRL(result.finalTotal)}
          </div>
          <div className="mt-2 text-xs text-zinc-500 tabular-nums">
            Taxa efetiva: {formatPercent(result.effectiveAnnualRatePct)} a.a.
            {adjustForInflation ? ' (real)' : ' (nominal)'}
          </div>
        </div>

        <div className="rounded-xl bg-[#111114] border border-[#232329] p-5 min-w-0">
          <div className="text-xs font-medium text-zinc-400">
            Total desembolsado (aportes)
          </div>
          <div className="mt-2 font-mono text-xl 2xl:text-2xl font-semibold tabular-nums text-zinc-200 whitespace-nowrap">
            {formatBRL(result.totalInvested)}
          </div>
          <div className="mt-2 text-xs text-zinc-500 tabular-nums">
            {(100 - interestSharePct).toLocaleString('pt-BR', {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}
            % do montante final
          </div>
        </div>

        <div className="rounded-xl bg-[#111114] border border-[#232329] p-5 min-w-0">
          <div className="text-xs font-medium text-zinc-400">
            Juros compostos gerados
          </div>
          <div className="mt-2 font-mono text-xl 2xl:text-2xl font-semibold tabular-nums text-emerald-400 whitespace-nowrap">
            +{formatBRL(result.totalInterest)}
          </div>
          <div className="mt-2 text-xs text-zinc-500 tabular-nums">
            {interestSharePct.toLocaleString('pt-BR', {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}
            % construído pelo efeito tempo
          </div>
        </div>

        <div className="rounded-xl bg-[#111114] border border-[#232329] p-5 min-w-0">
          <div className="text-xs font-medium text-zinc-400">
            Renda passiva estimada / mês
          </div>
          <div className="mt-2 font-mono text-xl 2xl:text-2xl font-semibold tabular-nums text-violet-300 whitespace-nowrap">
            {formatBRL(result.finalMonthlyPassiveIncome)}
          </div>
          <div className="mt-2 text-xs text-zinc-500">
            {result.fireReachedYear !== null
              ? `Meta de ${formatCompactBRL(targetPassiveIncome)}/mês atingida no Ano ${result.fireReachedYear}`
              : `Abaixo da meta de ${formatCompactBRL(targetPassiveIncome)}/mês neste prazo`}
          </div>
        </div>
      </section>

      {/* Two-Zone Sandbox: Chart Stage (7 cols) + Parameter Controls (5 cols) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Chart Stage */}
        <div className="xl:col-span-7 min-w-0 rounded-xl bg-[#111114] border border-[#232329] p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-5 border-b border-[#232329]">
            <div>
              <h2 className="text-base font-semibold text-[#F4F4F5]">
                Curva de acumulação composta
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Comparação ano a ano entre capital aportado e patrimônio com
                juros
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-violet-500" />
                Total acumulado
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-zinc-500" />
                Total aportado
              </span>
            </div>
          </div>

          <div className="mt-6 h-[320px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={result.points}
                margin={{ top: 10, right: 12, left: 6, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="investedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#71717A" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#71717A" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#232329"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#A1A1AA', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fill: '#71717A', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => {
                    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace('.', ',')}M`;
                    if (v >= 1_000) return `${Math.round(v / 1_000)}k`;
                    return `${Math.round(v)}`;
                  }}
                  width={54}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#17171C',
                    border: '1px solid #32323B',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F4F4F5',
                  }}
                  formatter={(value, name) => [
                    formatBRL(Number(value ?? 0)),
                    name === 'total'
                      ? 'Patrimônio total'
                      : name === 'invested'
                        ? 'Capital aportado'
                        : 'Juros acumulados',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#8B5CF6"
                  strokeWidth={2}
                  fill="url(#totalGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="invested"
                  stroke="#71717A"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fill="url(#investedGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Milestones summary strip */}
          <div className="mt-6 pt-5 border-t border-[#232329] grid grid-cols-3 gap-4 text-xs">
            {[
              result.points[Math.min(5, result.points.length - 1)],
              result.points[Math.min(10, result.points.length - 1)],
              result.points[result.points.length - 1],
            ].map((pt, idx) => (
              <div key={`${pt.year}-${idx}`}>
                <div className="text-zinc-500">{pt.label}</div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-zinc-100">
                  {formatCompactBRL(pt.total)}
                </div>
                <div className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-500">
                  Renda {formatCompactBRL(pt.monthlyPassiveIncome)}/mês
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Control Deck */}
        <div className="xl:col-span-5 rounded-xl bg-[#111114] border border-[#232329] p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#232329]">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-violet-400" />
              <h2 className="text-base font-semibold text-[#F4F4F5]">
                Parâmetros da simulação
              </h2>
            </div>
            <button
              type="button"
              onClick={handleSyncFromUserData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#32323B] px-2.5 py-1 text-xs font-medium text-zinc-300 hover:bg-[#191920] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Usar meus dados</span>
            </button>
          </div>

          {/* Benchmark Rate Presets */}
          <div>
            <span className="block text-xs font-medium text-zinc-300 mb-2">
              Referência de rentabilidade anual
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    id: 'cdi_100',
                    label: `100% CDI (${formatPercent(macro.cdiAnnual)})`,
                  },
                  {
                    id: 'cdi_110',
                    label: `110% CDI (${formatPercent(macro.cdiAnnual * 1.1)})`,
                  },
                  {
                    id: 'ipca_6',
                    label: `IPCA + 6% (${formatPercent(macro.ipcaAnnualEstimate + 6)})`,
                  },
                  { id: 'custom', label: 'Taxa personalizada' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setRatePreset(preset.id)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium text-left transition-colors ${
                    ratePreset === preset.id
                      ? 'border-violet-500 bg-violet-500/10 text-violet-200'
                      : 'border-[#27272F] bg-[#0C0C0F] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {ratePreset === 'custom' && (
            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="sim-custom-rate" className="text-zinc-300">
                  Taxa anual nominal personalizada
                </label>
                <span className="font-mono tabular-nums text-violet-300">
                  {formatPercent(customRatePct)} a.a.
                </span>
              </div>
              <input
                id="sim-custom-rate"
                type="range"
                min={2}
                max={24}
                step={0.25}
                value={customRatePct}
                onChange={(e) => setCustomRatePct(Number(e.target.value))}
                className="mt-2 w-full"
              />
            </div>
          )}

          {/* Initial Amount */}
          <div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <label htmlFor="sim-initial" className="text-zinc-300">
                Aporte inicial
              </label>
              <div className="flex items-center rounded-md bg-[#09090B] border border-[#2C2C35] px-2 py-1 focus-within:border-violet-500">
                <span className="text-[11px] font-mono text-zinc-500 mr-1 select-none">
                  R$
                </span>
                <input
                  id="sim-initial-number"
                  type="number"
                  min={0}
                  step={100}
                  aria-label="Valor exato do aporte inicial em reais"
                  value={initialAmount}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setInitialAmount(
                      Number.isFinite(val) && val >= 0 ? val : 0
                    );
                  }}
                  className="w-24 bg-transparent text-right font-mono text-xs tabular-nums text-zinc-100 focus:outline-none"
                />
              </div>
            </div>
            <input
              id="sim-initial"
              type="range"
              min={0}
              max={500000}
              step={2500}
              value={Math.min(500000, initialAmount)}
              onChange={(e) => setInitialAmount(Number(e.target.value))}
              className="mt-2 w-full"
            />
          </div>

          {/* Monthly Contribution */}
          <div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <label htmlFor="sim-monthly" className="text-zinc-300">
                Aporte mensal recorrente
              </label>
              <div className="flex items-center rounded-md bg-[#09090B] border border-[#2C2C35] px-2 py-1 focus-within:border-violet-500">
                <span className="text-[11px] font-mono text-zinc-500 mr-1 select-none">
                  R$
                </span>
                <input
                  id="sim-monthly-number"
                  type="number"
                  min={0}
                  step={50}
                  aria-label="Valor exato do aporte mensal em reais"
                  value={monthlyContribution}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setMonthlyContribution(
                      Number.isFinite(val) && val >= 0 ? val : 0
                    );
                  }}
                  className="w-20 bg-transparent text-right font-mono text-xs tabular-nums text-zinc-100 focus:outline-none"
                />
                <span className="text-[11px] font-mono text-zinc-500 ml-1 select-none">
                  /mês
                </span>
              </div>
            </div>
            <input
              id="sim-monthly"
              type="range"
              min={0}
              max={20000}
              step={100}
              value={Math.min(20000, monthlyContribution)}
              onChange={(e) => setMonthlyContribution(Number(e.target.value))}
              className="mt-2 w-full"
            />
          </div>

          {/* Horizon */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sim-years" className="text-zinc-300">
                Horizonte de acumulação
              </label>
              <span className="font-mono tabular-nums text-zinc-100">
                {years} {years === 1 ? 'ano' : 'anos'}
              </span>
            </div>
            <input
              id="sim-years"
              type="range"
              min={1}
              max={35}
              step={1}
              value={years}
              onChange={(e) => setYears(Number(e.target.value))}
              className="mt-2 w-full"
            />
          </div>

          {/* FIRE Passive Income Target */}
          <div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <label htmlFor="sim-fire-target" className="text-zinc-300">
                Meta de independência (renda passiva)
              </label>
              <div className="flex items-center rounded-md bg-[#09090B] border border-[#2C2C35] px-2 py-1 focus-within:border-violet-500">
                <span className="text-[11px] font-mono text-zinc-500 mr-1 select-none">
                  R$
                </span>
                <input
                  id="sim-fire-target-number"
                  type="number"
                  min={500}
                  step={100}
                  aria-label="Valor exato da meta de renda passiva mensal em reais"
                  value={targetPassiveIncome}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setTargetPassiveIncome(
                      Number.isFinite(val) && val >= 0 ? val : 0
                    );
                  }}
                  className="w-20 bg-transparent text-right font-mono text-xs tabular-nums text-zinc-100 focus:outline-none"
                />
                <span className="text-[11px] font-mono text-zinc-500 ml-1 select-none">
                  /mês
                </span>
              </div>
            </div>
            <input
              id="sim-fire-target"
              type="range"
              min={1000}
              max={30000}
              step={500}
              value={Math.min(30000, targetPassiveIncome)}
              onChange={(e) => setTargetPassiveIncome(Number(e.target.value))}
              className="mt-2 w-full"
            />
          </div>

          {/* Inflation Adjustment Toggle */}
          <div className="pt-3 border-t border-[#232329] flex items-center justify-between gap-3">
            <div>
              <label
                htmlFor="sim-inflation-toggle"
                className="text-xs font-medium text-zinc-200 cursor-pointer"
              >
                Descontar inflação (IPCA {formatPercent(macro.ipcaAnnualEstimate)})
              </label>
              <p className="text-[11px] text-zinc-500">
                Exibe projeção em poder de compra de hoje
              </p>
            </div>
            <input
              id="sim-inflation-toggle"
              type="checkbox"
              checked={adjustForInflation}
              onChange={(e) => setAdjustForInflation(e.target.checked)}
              className="h-4 w-4 accent-violet-600 rounded cursor-pointer"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
