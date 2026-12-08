import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  MessageSquareText,
} from 'lucide-react';
import type {
  MacroIndicators,
  PortfolioMetrics,
} from '../types/finance';
import { ACADEMY_MODULES, type AcademyModule } from '../data/seedData';
import {
  calculateCdbVsLci,
  calculateEmergencyFund,
  calculateRealAnnualRate,
  formatBRL,
  formatPercent,
} from '../utils/finance';

interface AcademyViewProps {
  macro: MacroIndicators;
  monthlyExpenses: number;
  monthlySurplus: number;
  housingExpense: number;
  portfolioMetrics: PortfolioMetrics;
  completedLessons: string[];
  onToggleComplete: (lessonId: string) => void;
  onAskCopilot: (prompt: string) => void;
}

export function AcademyView({
  macro,
  monthlyExpenses,
  monthlySurplus,
  housingExpense,
  portfolioMetrics,
  completedLessons,
  onToggleComplete,
  onAskCopilot,
}: AcademyViewProps) {
  const [selectedId, setSelectedId] = useState<string>(ACADEMY_MODULES[0].id);

  // Interactive micro-simulator states
  const [cdbPct, setCdbPct] = useState(110);
  const [lciPct, setLciPct] = useState(92);
  const [fixedDays, setFixedDays] = useState(730);
  const [efMonths, setEfMonths] = useState(6);
  const [fiiMonthlyYieldPct, setFiiMonthlyYieldPct] = useState(0.85);

  const selectedModule: AcademyModule =
    ACADEMY_MODULES.find((m) => m.id === selectedId) ?? ACADEMY_MODULES[0];
  const isCompleted = completedLessons.includes(selectedModule.id);

  const progressPct = Math.round(
    (completedLessons.length / ACADEMY_MODULES.length) * 100
  );

  // Live calculations connected to user's actual numbers and BCB Selic
  const realInterestRate = calculateRealAnnualRate(
    macro.selicMeta,
    macro.ipcaAnnualEstimate
  );

  const effectiveMonthlyExpenses =
    monthlyExpenses > 0 ? monthlyExpenses : 5000;
  const effectiveBalance = Math.max(
    5000,
    monthlySurplus > 0 ? monthlySurplus * 3 : 10000
  );

  const emergencyCalc = calculateEmergencyFund(
    effectiveMonthlyExpenses,
    efMonths,
    macro.cdiAnnual,
    Math.max(0, monthlySurplus)
  );

  const cdbVsLci = calculateCdbVsLci(
    effectiveBalance,
    macro.cdiAnnual,
    cdbPct,
    lciPct,
    fixedDays
  );

  const targetHousing = housingExpense > 0 ? housingExpense : 2500;
  const fiiCapitalNeeded =
    fiiMonthlyYieldPct > 0 ? targetHousing / (fiiMonthlyYieldPct / 100) : 0;

  const fixedIncomePct = portfolioMetrics.allocationByClass
    .filter(
      (c) =>
        c.assetClass === 'Tesouro Direto' ||
        c.assetClass === 'CDB / Renda Fixa'
    )
    .reduce((acc, item) => acc + item.percentage, 0);

  const variableIncomePct = Math.max(0, 100 - fixedIncomePct);

  const renderPracticalLab = (mod: AcademyModule) => {
    switch (mod.simulatorType) {
      case 'selic_impact':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="text-xs text-zinc-500">Selic Meta (BCB)</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-violet-300">
                  {formatPercent(macro.selicMeta)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">IPCA 12m</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-zinc-200">
                  {formatPercent(macro.ipcaAnnualEstimate)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">Juro Real Atual</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-400">
                  +{formatPercent(realInterestRate)}
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              Com sua carteira atual de{' '}
              <span className="font-mono text-zinc-200">
                {formatBRL(portfolioMetrics.totalMarketValue)}
              </span>{' '}
              (sendo{' '}
              <span className="font-mono text-zinc-200">
                {fixedIncomePct.toFixed(0)}%
              </span>{' '}
              em Renda Fixa), cada 100% da Selic gera aproximadamente{' '}
              <span className="font-mono text-emerald-400">
                {formatBRL(
                  (portfolioMetrics.totalMarketValue * (fixedIncomePct / 100)) *
                    (macro.selicMonthly / 100)
                )}
              </span>{' '}
              brutos ao mês apenas na parcela pós-fixada.
            </p>
          </div>
        );

      case 'emergency_fund':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="acad-ef-months" className="text-zinc-300">
                Cobertura desejada (baseada nos seus gastos mensais de{' '}
                <span className="font-mono text-zinc-100">
                  {formatBRL(effectiveMonthlyExpenses)}
                </span>
                )
              </label>
              <span className="font-mono text-violet-300">
                {efMonths} meses
              </span>
            </div>
            <input
              id="acad-ef-months"
              type="range"
              min={3}
              max={12}
              step={1}
              value={efMonths}
              onChange={(e) => setEfMonths(Number(e.target.value))}
              className="w-full"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <div className="text-xs text-zinc-500">Reserva ideal</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-100">
                  {formatBRL(emergencyCalc.targetAmount)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">
                  Rendimento líquido / mês (100% CDI)
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-400">
                  +{formatBRL(emergencyCalc.monthlyNetYieldAtCdi)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">
                  Tempo no ritmo do seu saldo
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-200">
                  {emergencyCalc.monthsToBuild
                    ? `${emergencyCalc.monthsToBuild} meses`
                    : 'Saldo negativo'}
                </div>
              </div>
            </div>
          </div>
        );

      case 'cdb_vs_lci':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="acad-cdb" className="text-zinc-400">
                    CDB (% CDI)
                  </label>
                  <span className="font-mono text-zinc-100">{cdbPct}%</span>
                </div>
                <input
                  id="acad-cdb"
                  type="range"
                  min={95}
                  max={130}
                  step={1}
                  value={cdbPct}
                  onChange={(e) => setCdbPct(Number(e.target.value))}
                  className="mt-1.5 w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="acad-lci" className="text-zinc-400">
                    LCI/LCA (% CDI)
                  </label>
                  <span className="font-mono text-zinc-100">{lciPct}%</span>
                </div>
                <input
                  id="acad-lci"
                  type="range"
                  min={80}
                  max={110}
                  step={1}
                  value={lciPct}
                  onChange={(e) => setLciPct(Number(e.target.value))}
                  className="mt-1.5 w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="acad-days" className="text-zinc-400">
                    Prazo (dias)
                  </label>
                  <span className="font-mono text-zinc-100">{fixedDays}d</span>
                </div>
                <input
                  id="acad-days"
                  type="range"
                  min={180}
                  max={1080}
                  step={90}
                  value={fixedDays}
                  onChange={(e) => setFixedDays(Number(e.target.value))}
                  className="mt-1.5 w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#232329]">
              <div>
                <div className="text-xs text-zinc-500">
                  CDB líquido (IR {cdbVsLci.irRatePct}%)
                </div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-zinc-100">
                  {formatBRL(cdbVsLci.cdbFinalNet)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">LCI/LCA (Isento IR)</div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-zinc-100">
                  {formatBRL(cdbVsLci.lciFinalNet)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">
                  Melhor opção ({formatBRL(effectiveBalance)})
                </div>
                <div className="mt-1 font-mono text-base font-semibold text-emerald-400">
                  {cdbVsLci.winner}{' '}
                  {cdbVsLci.differenceBRL >= 1
                    ? `(+${formatBRL(cdbVsLci.differenceBRL)})`
                    : ''}
                </div>
              </div>
            </div>
          </div>
        );

      case 'fii_income':
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="acad-fii-dy" className="text-zinc-300">
                Dividend Yield mensal estimado (isento de IR)
              </label>
              <span className="font-mono text-violet-300">
                {fiiMonthlyYieldPct.toFixed(2)}% a.m.
              </span>
            </div>
            <input
              id="acad-fii-dy"
              type="range"
              min={0.5}
              max={1.25}
              step={0.05}
              value={fiiMonthlyYieldPct}
              onChange={(e) => setFiiMonthlyYieldPct(Number(e.target.value))}
              className="w-full"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <div className="text-xs text-zinc-500">
                  Sua despesa atual de Moradia
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-100">
                  {formatBRL(targetHousing)} / mês
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">
                  Capital em FIIs para cobrir 100% da moradia
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-400">
                  {formatBRL(fiiCapitalNeeded)}
                </div>
              </div>
            </div>
          </div>
        );

      default:
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <div className="text-xs text-zinc-500">Sua Renda Fixa atual</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-100">
                {fixedIncomePct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500">
                Sua Renda Variável atual
              </div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-violet-300">
                {variableIncomePct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500">
                Referência Selic / CDI
              </div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-400">
                {formatPercent(macro.selicMeta)} / {formatPercent(macro.cdiAnnual)}
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact Learning Progress Strip */}
      <div className="rounded-xl bg-[#111114] border border-[#232329] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#F4F4F5]">
            Trilha prática de fundamentos
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Exemplos dinâmicos conectados à taxa Selic real ({formatPercent(macro.selicMeta)}) e aos seus próprios dados
          </p>
        </div>
        <div className="flex items-center gap-4 min-w-[200px]">
          <div className="flex-1 h-1.5 rounded-full bg-[#1E1E25] overflow-hidden">
            <div
              className="h-full rounded-full bg-violet-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="font-mono text-xs tabular-nums text-zinc-300 whitespace-nowrap">
            {completedLessons.length}/{ACADEMY_MODULES.length} concluídos
          </span>
        </div>
      </div>

      {/* Main Split: Curriculum Rail (4 cols) + Interactive Lesson (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <nav
          aria-label="Módulos da academia"
          className="lg:col-span-4 rounded-xl bg-[#111114] border border-[#232329] divide-y divide-[#1F1F26]"
        >
          {ACADEMY_MODULES.map((mod) => {
            const active = mod.id === selectedModule.id;
            const done = completedLessons.includes(mod.id);
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setSelectedId(mod.id)}
                className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-3 focus-visible:outline-2 focus-visible:outline-violet-500 ${
                  active ? 'bg-[#191922]' : 'hover:bg-[#15151B]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs text-zinc-500">
                    {mod.order} · {mod.track} · {mod.readTime}
                  </div>
                  <div
                    className={`mt-1 text-sm font-medium ${
                      active ? 'text-[#F4F4F5]' : 'text-zinc-300'
                    }`}
                  >
                    {mod.title}
                  </div>
                </div>
                {done && (
                  <CheckCircle2
                    aria-label="Módulo concluído"
                    className="h-4 w-4 text-emerald-400 shrink-0 mt-1"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Lesson Body */}
        <article className="lg:col-span-8 rounded-xl bg-[#111114] border border-[#232329] p-6 sm:p-8 space-y-7">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#232329]">
            <div className="max-w-2xl">
              <div className="text-xs text-zinc-400">
                Módulo {selectedModule.order} · {selectedModule.track} ·{' '}
                {selectedModule.readTime} de leitura
              </div>
              <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[#F4F4F5]">
                {selectedModule.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                {selectedModule.summary}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onToggleComplete(selectedModule.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isCompleted
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20'
                  : 'border border-[#32323B] text-zinc-200 hover:bg-[#191920]'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              <span>{isCompleted ? 'Concluído' : 'Marcar como concluído'}</span>
            </button>
          </div>

          {/* Structured Lesson Points */}
          <div className="space-y-5 max-w-3xl">
            <div>
              <h4 className="text-xs font-semibold text-zinc-200">
                Conceito central
              </h4>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
                {selectedModule.coreConcept}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#232329]">
              <div>
                <h4 className="text-xs font-semibold text-emerald-400">
                  Regra prática
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
                  {selectedModule.practicalRule}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-amber-400">
                  Armadilha comum
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
                  {selectedModule.commonPitfall}
                </p>
              </div>
            </div>
          </div>

          {/* Connected Interactive Simulator */}
          <div className="pt-6 border-t border-[#232329]">
            <div className="mb-4">
              <h4 className="text-sm font-semibold text-[#F4F4F5]">
                Na prática com seus números
              </h4>
              <p className="text-xs text-zinc-500">
                Cálculo dinâmico usando seus lançamentos, carteira e taxa Selic
                atual
              </p>
            </div>
            <div className="rounded-lg bg-[#0B0B0E] border border-[#232329] p-5">
              {renderPracticalLab(selectedModule)}
            </div>
          </div>

          {/* Direct Copilot Action */}
          <div className="pt-4 border-t border-[#232329] flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs text-zinc-400">
              Quer aprofundar este tema usando a sua carteira real como exemplo?
            </span>
            <button
              type="button"
              onClick={() => onAskCopilot(selectedModule.copilotPrompt)}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap"
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              <span>Aprofundar com o Copiloto IA</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
