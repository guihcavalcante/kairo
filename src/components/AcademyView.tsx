import { useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Compass,
  HelpCircle,
  MessageSquareText,
  XCircle,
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
  calculateTesouroMarkToMarket,
  formatBRL,
  formatPercent,
  getAcademyRank,
  isFixedIncomeClass,
} from '../utils/finance';

interface AcademyViewProps {
  macro: MacroIndicators;
  monthlyExpenses: number;
  monthlySurplus: number;
  housingExpense: number;
  portfolioMetrics: PortfolioMetrics;
  completedLessons: string[];
  completedQuizzes: string[];
  onToggleComplete: (lessonId: string) => void;
  onCompleteQuiz: (moduleId: string) => void;
  onAskCopilot: (prompt: string) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C'] as const;

export function AcademyView({
  macro,
  monthlyExpenses,
  monthlySurplus,
  housingExpense,
  portfolioMetrics,
  completedLessons,
  completedQuizzes,
  onToggleComplete,
  onCompleteQuiz,
  onAskCopilot,
}: AcademyViewProps) {
  const [selectedId, setSelectedId] = useState<string>(ACADEMY_MODULES[0].id);

  // Interactive micro-simulator states
  const [cdbPct, setCdbPct] = useState(110);
  const [lciPct, setLciPct] = useState(92);
  const [fixedDays, setFixedDays] = useState(730);
  const [efMonths, setEfMonths] = useState(6);
  const [fiiMonthlyYieldPct, setFiiMonthlyYieldPct] = useState(0.85);
  const [tesouroYears, setTesouroYears] = useState(10);
  const [tesouroRateShift, setTesouroRateShift] = useState(-1.5);

  // Quiz answer tracking per module id
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, number>
  >({});

  const selectedIndex = ACADEMY_MODULES.findIndex((m) => m.id === selectedId);
  const selectedModule: AcademyModule =
    ACADEMY_MODULES[selectedIndex] ?? ACADEMY_MODULES[0];
  const nextModule: AcademyModule | null =
    selectedIndex >= 0 && selectedIndex < ACADEMY_MODULES.length - 1
      ? ACADEMY_MODULES[selectedIndex + 1]
      : null;

  const isCompleted = completedLessons.includes(selectedModule.id);
  const isQuizPassedPersisted = completedQuizzes.includes(selectedModule.id);
  const currentChoice = selectedAnswers[selectedModule.id];
  const hasAnsweredNow = currentChoice !== undefined;
  const isChoiceCorrect =
    hasAnsweredNow && currentChoice === selectedModule.quiz.correctIndex;

  const totalSteps = ACADEMY_MODULES.length * 2;
  const earnedSteps = completedLessons.length + completedQuizzes.length;
  const progressPct = Math.round((earnedSteps / totalSteps) * 100);
  const currentRank = getAcademyRank(
    completedLessons.length,
    completedQuizzes.length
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

  const tesouroPrincipal = Math.max(10000, effectiveBalance);
  const tesouroContractedReal = 6.5;
  const tesouroMarketReal = Math.max(
    1,
    Number((tesouroContractedReal + tesouroRateShift).toFixed(2))
  );
  const tesouroCalc = calculateTesouroMarkToMarket({
    principal: tesouroPrincipal,
    selicAnnualPct: macro.selicMeta,
    ipcaAnnualPct: macro.ipcaAnnualEstimate,
    contractedRealRatePct: tesouroContractedReal,
    marketRealRatePct: tesouroMarketReal,
    yearsToMaturity: tesouroYears,
    holdingYears: 1,
  });

  const targetHousing = housingExpense > 0 ? housingExpense : 2500;
  const fiiCapitalNeeded =
    fiiMonthlyYieldPct > 0 ? targetHousing / (fiiMonthlyYieldPct / 100) : 0;

  const fixedIncomePct = portfolioMetrics.allocationByClass
    .filter((c) => isFixedIncomeClass(c.assetClass))
    .reduce((acc, item) => acc + item.percentage, 0);

  const variableIncomePct =
    portfolioMetrics.totalMarketValue > 0
      ? Math.max(0, 100 - fixedIncomePct)
      : 0;

  const handleSelectQuizOption = (optionIndex: number) => {
    setSelectedAnswers((prev) => ({
      ...prev,
      [selectedModule.id]: optionIndex,
    }));
    if (optionIndex === selectedModule.quiz.correctIndex) {
      onCompleteQuiz(selectedModule.id);
    }
  };

  const handleRetryQuiz = () => {
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      delete next[selectedModule.id];
      return next;
    });
  };

  const handleCompleteAndAdvance = () => {
    if (!isCompleted) {
      onToggleComplete(selectedModule.id);
    }
    if (nextModule) {
      setSelectedId(nextModule.id);
    }
  };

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
                  portfolioMetrics.totalMarketValue *
                    (fixedIncomePct / 100) *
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

      case 'tesouro_compare': {
        const isPositiveMtm = tesouroCalc.markToMarketImpactBRL >= 0;
        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-zinc-400">
                Simulação com{' '}
                <span className="font-mono text-zinc-100">
                  {formatBRL(tesouroPrincipal)}
                </span>{' '}
                comprados a IPCA + {tesouroContractedReal.toFixed(1).replace('.', ',')}%
                e resgatados após 1 ano
              </div>
              <div
                role="group"
                aria-label="Cenários rápidos de marcação a mercado"
                className="flex items-center gap-1.5"
              >
                {[
                  { label: 'Juros caem (-2 p.p.)', shift: -2 },
                  { label: 'Estável (0)', shift: 0 },
                  { label: 'Juros sobem (+2 p.p.)', shift: 2 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setTesouroRateShift(preset.shift)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      tesouroRateShift === preset.shift
                        ? 'border-violet-500 bg-violet-500/15 text-violet-200'
                        : 'border-[#272730] bg-[#111114] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="acad-tesouro-shift" className="text-zinc-300">
                    Taxa futura do IPCA+ no mercado
                  </label>
                  <span className="font-mono tabular-nums text-violet-300">
                    IPCA + {tesouroMarketReal.toFixed(2).replace('.', ',')}% (
                    {tesouroRateShift > 0 ? '+' : ''}
                    {tesouroRateShift.toFixed(2).replace('.', ',')} p.p.)
                  </span>
                </div>
                <input
                  id="acad-tesouro-shift"
                  type="range"
                  min={-3}
                  max={3}
                  step={0.25}
                  value={tesouroRateShift}
                  onChange={(e) => setTesouroRateShift(Number(e.target.value))}
                  className="mt-1.5 w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="acad-tesouro-years" className="text-zinc-300">
                    Prazo até o vencimento do título
                  </label>
                  <span className="font-mono tabular-nums text-zinc-100">
                    {tesouroYears} anos
                  </span>
                </div>
                <input
                  id="acad-tesouro-years"
                  type="range"
                  min={3}
                  max={25}
                  step={1}
                  value={tesouroYears}
                  onChange={(e) => setTesouroYears(Number(e.target.value))}
                  className="mt-1.5 w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[#232329]">
              <div>
                <div className="text-xs text-zinc-500">
                  Tesouro Selic (após 1 ano)
                </div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-zinc-100">
                  {formatBRL(tesouroCalc.selicEarlyValue)}
                </div>
                <div className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-400">
                  {formatPercent(tesouroCalc.selicEarlyReturnPct, true)} · sem
                  choque de taxa
                </div>
              </div>

              <div>
                <div className="text-xs text-zinc-500">
                  Tesouro IPCA+ (venda em 1 ano)
                </div>
                <div
                  className={`mt-1 font-mono text-base font-semibold tabular-nums ${
                    tesouroCalc.ipcaEarlyReturnPct >= 0
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {formatBRL(tesouroCalc.ipcaEarlyValue)}
                </div>
                <div
                  className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                    tesouroCalc.ipcaEarlyReturnPct >= 0
                      ? 'text-emerald-400/90'
                      : 'text-rose-400/90'
                  }`}
                >
                  {formatPercent(tesouroCalc.ipcaEarlyReturnPct, true)} no
                  resgate antecipado
                </div>
              </div>

              <div>
                <div className="text-xs text-zinc-500">
                  Marcação a mercado (vs. curva)
                </div>
                <div
                  className={`mt-1 font-mono text-base font-semibold tabular-nums ${
                    Math.abs(tesouroCalc.markToMarketImpactBRL) < 1
                      ? 'text-zinc-200'
                      : isPositiveMtm
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                  }`}
                >
                  {tesouroCalc.markToMarketImpactBRL > 0 ? '+' : ''}
                  {formatBRL(tesouroCalc.markToMarketImpactBRL)}
                </div>
                <div className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-400">
                  {formatPercent(tesouroCalc.markToMarketImpactPct, true)}{' '}
                  ({tesouroCalc.remainingYears}a restantes)
                </div>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-zinc-400">
              {tesouroRateShift < 0
                ? 'Quando o juro real cai antes do vencimento, seu título antigo que paga taxa maior se valoriza na hora.'
                : tesouroRateShift > 0
                  ? 'Quando o juro real sobe antes do vencimento, o preço de venda antecipada cai (quanto mais longo o prazo, maior a queda).'
                  : 'Sem variação na taxa de mercado, o título acompanha exatamente a curva contratada.'}{' '}
              Levando até o vencimento ({tesouroYears} anos), o Tesouro IPCA+
              garante{' '}
              <span className="font-mono text-zinc-200 tabular-nums">
                {formatBRL(tesouroCalc.ipcaMaturityValue)}
              </span>{' '}
              brutos independente das oscilações no meio do caminho.
            </p>
          </div>
        );
      }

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
                {formatPercent(macro.selicMeta)} /{' '}
                {formatPercent(macro.cdiAnnual)}
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Gamified Progressive Learning Strip */}
      <div className="rounded-xl bg-[#111114] border border-[#232329] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-violet-300 font-medium">
              <Award className="h-3.5 w-3.5" />
              <span>Nível atual: {currentRank}</span>
            </div>
            <h2 className="mt-1 text-base font-semibold text-[#F4F4F5]">
              Trilha prática de investimentos
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Conectada à Selic real ({formatPercent(macro.selicMeta)}) e CDI (
              {formatPercent(macro.cdiAnnual)}) do Banco Central, com missões e
              desafios práticos
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-mono text-xs tabular-nums">
            <div>
              <div className="text-[11px] font-sans text-zinc-500">
                Módulos lidos
              </div>
              <div className="text-sm font-semibold text-zinc-100">
                {completedLessons.length}/{ACADEMY_MODULES.length}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-zinc-500">
                Desafios acertados
              </div>
              <div className="text-sm font-semibold text-emerald-400">
                {completedQuizzes.length}/{ACADEMY_MODULES.length}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-zinc-500">
                Progresso geral
              </div>
              <div className="text-sm font-semibold text-violet-300">
                {progressPct}%
              </div>
            </div>
          </div>
        </div>

        <div className="h-1.5 w-full rounded-full bg-[#1E1E25] overflow-hidden">
          <div
            className="h-full rounded-full bg-violet-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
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
            const quizDone = completedQuizzes.includes(mod.id);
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
                  {quizDone && (
                    <div className="mt-1 text-[11px] text-emerald-400/90">
                      Desafio concluído
                    </div>
                  )}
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
              <span>
                {isCompleted ? 'Módulo concluído' : 'Marcar como concluído'}
              </span>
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

          {/* Practical Mission */}
          <div className="pt-6 border-t border-[#232329]">
            <div className="flex items-start gap-3">
              <Compass className="h-4 w-4 text-violet-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-[#F4F4F5]">
                  Missão prática no Kairo
                </h4>
                <p className="mt-1 text-sm leading-relaxed text-zinc-300">
                  {selectedModule.mission}
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Mini-Challenge Quiz */}
          <div className="pt-6 border-t border-[#232329] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-violet-400" />
                <h4 className="text-sm font-semibold text-[#F4F4F5]">
                  Mini-Desafio de fixação
                </h4>
              </div>
              {isQuizPassedPersisted && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Desafio concluído</span>
                </span>
              )}
            </div>

            <p className="text-sm font-medium text-zinc-200 leading-relaxed">
              {selectedModule.quiz.question}
            </p>

            <div className="space-y-2.5">
              {selectedModule.quiz.options.map((option, idx) => {
                const isSelected = currentChoice === idx;
                const isRightOption = idx === selectedModule.quiz.correctIndex;

                let optionStyles =
                  'border-[#272730] bg-[#0B0B0E] text-zinc-300 hover:border-violet-500/60 hover:bg-[#14141B]';
                if (hasAnsweredNow) {
                  if (isSelected && isRightOption) {
                    optionStyles =
                      'border-emerald-500/60 bg-emerald-500/10 text-emerald-100';
                  } else if (isSelected && !isRightOption) {
                    optionStyles =
                      'border-rose-500/60 bg-rose-500/10 text-rose-200';
                  } else if (isRightOption) {
                    optionStyles =
                      'border-emerald-500/30 bg-[#0D1311] text-emerald-200/90';
                  } else {
                    optionStyles =
                      'border-[#1F1F26] bg-[#0B0B0E] text-zinc-500';
                  }
                }

                return (
                  <button
                    key={`${selectedModule.id}-opt-${idx}`}
                    type="button"
                    onClick={() => handleSelectQuizOption(idx)}
                    className={`w-full rounded-lg border px-4 py-3 text-left text-xs sm:text-sm transition-colors flex items-start gap-3 focus-visible:outline-2 focus-visible:outline-violet-500 ${optionStyles}`}
                  >
                    <span className="font-mono text-xs font-semibold text-zinc-400 mt-0.5 shrink-0">
                      {OPTION_LETTERS[idx]}.
                    </span>
                    <span className="flex-1 leading-relaxed">{option}</span>
                  </button>
                );
              })}
            </div>

            {hasAnsweredNow && (
              <div
                role="status"
                className={`rounded-lg border p-4 text-xs leading-relaxed space-y-3 ${
                  isChoiceCorrect
                    ? 'border-emerald-500/30 bg-emerald-500/5 text-zinc-200'
                    : 'border-rose-500/30 bg-rose-500/5 text-zinc-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  {isChoiceCorrect ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div
                      className={`font-semibold ${
                        isChoiceCorrect ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {isChoiceCorrect
                        ? 'Resposta correta!'
                        : 'Quase lá — revise o conceito:'}
                    </div>
                    <p className="mt-1 text-zinc-300">
                      {selectedModule.quiz.explanation}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {isChoiceCorrect ? (
                    <button
                      type="button"
                      onClick={handleCompleteAndAdvance}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500 transition-colors"
                    >
                      <span>
                        {nextModule
                          ? `Concluir e ir para ${nextModule.order}`
                          : 'Concluir módulo'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRetryQuiz}
                      className="rounded-lg border border-[#32323B] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#191920]"
                    >
                      Tentar novamente
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Direct Copilot Action */}
          <div className="pt-4 border-t border-[#232329] flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs text-zinc-400">
              Quer aprofundar este tema com o Mentor Kairo usando sua carteira
              real?
            </span>
            <button
              type="button"
              onClick={() => onAskCopilot(selectedModule.copilotPrompt)}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap"
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              <span>Aprofundar com o Copiloto Kairo</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
