import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Send,
  Trash2,
} from 'lucide-react';
import type {
  ChatMessage,
  MacroIndicators,
  PortfolioMetrics,
  SavingsGoal,
} from '../types/finance';
import { sendCopilotMessage } from '../services/api';
import { formatBRL, formatPercent, type CashflowSummary } from '../utils/finance';

interface CopilotViewProps {
  history: ChatMessage[];
  onAppendMessages: (msgs: ChatMessage[]) => void;
  onClearHistory: () => void;
  cashflow: CashflowSummary;
  portfolio: PortfolioMetrics;
  goals: SavingsGoal[];
  macro: MacroIndicators;
  prefilledPrompt: string | null;
  onConsumePrefilledPrompt: () => void;
}

const STARTER_PROMPTS = [
  'Revise minha carteira atual e aponte riscos ou concentrações nas minhas teses.',
  'Analise minhas despesas por categoria e sugira como aumentar minha taxa de poupança.',
  'Com a Selic atual, onde faz mais sentido alocar meu saldo disponível deste mês?',
  'Avalie se minhas metas de economia estão compatíveis com minha capacidade de aporte.',
];

function renderSafeFormattedText(text: string) {
  const lines = text.split('\n');
  return lines.map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={idx} className="h-2" />;
    }

    // Simple safe inline bold parsing (**text**)
    const parts = trimmed.split(/(\*\*[^*]+\*\*)/g).map((part, pIdx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={pIdx} className="font-semibold text-zinc-100">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={pIdx}>{part}</span>;
    });

    if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
      const headingText = trimmed.replace(/^#{2,3}\s+/, '');
      return (
        <h4
          key={idx}
          className="mt-3 mb-1 text-sm font-semibold text-zinc-100"
        >
          {headingText}
        </h4>
      );
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      return (
        <div key={idx} className="flex items-start gap-2 pl-1 my-1">
          <span className="text-violet-400 mt-0.5 select-none">•</span>
          <span className="flex-1">{parts.slice(0).map((p, i) => (i === 0 && typeof p.props.children === 'string' ? <span key={i}>{p.props.children.replace(/^[-*]\s+/, '')}</span> : p))}</span>
        </div>
      );
    }

    return (
      <p key={idx} className="my-1 leading-relaxed">
        {parts}
      </p>
    );
  });
}

export function CopilotView({
  history,
  onAppendMessages,
  onClearHistory,
  cashflow,
  portfolio,
  goals,
  macro,
  prefilledPrompt,
  onConsumePrefilledPrompt,
}: CopilotViewProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefilledPrompt) {
      setInput(prefilledPrompt);
      onConsumePrefilledPrompt();
    }
  }, [prefilledPrompt, onConsumePrefilledPrompt]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [history, sending]);

  const buildFinancialContext = () => ({
    indicadoresMacroBCB: {
      selicMetaAnualPct: macro.selicMeta,
      cdiAnualPct: macro.cdiAnnual,
      ipca12mPct: macro.ipcaAnnualEstimate,
      fonte: macro.source,
    },
    fluxoMensal: {
      totalEntradasBRL: cashflow.totalIncome,
      totalSaidasBRL: cashflow.totalExpense,
      saldoDisponivelBRL: cashflow.netBalance,
      taxaPoupancaPct: Number(cashflow.savingsRatePct.toFixed(1)),
      gastosPorCategoria: cashflow.categoryBreakdown.map((c) => ({
        categoria: c.category,
        valorBRL: c.amount,
        percentual: Number(c.percentage.toFixed(1)),
      })),
    },
    metasEconomia: goals.map((g) => ({
      nome: g.name,
      acumuladoBRL: g.currentAmount,
      alvoBRL: g.targetAmount,
      prazo: g.deadline,
    })),
    carteiraInvestimentos: {
      valorMercadoTotalBRL: Number(portfolio.totalMarketValue.toFixed(2)),
      resultadoTotalBRL: Number(portfolio.totalGainValue.toFixed(2)),
      rentabilidadeTotalPct: Number(portfolio.totalGainPercent.toFixed(2)),
      alocacaoPorClasse: portfolio.allocationByClass.map((a) => ({
        classe: a.assetClass,
        percentual: Number(a.percentage.toFixed(1)),
        valorBRL: Number(a.value.toFixed(2)),
      })),
      ativosETeses: portfolio.enrichedAssets.map((a) => ({
        ticker: a.ticker,
        nome: a.name,
        classe: a.assetClass,
        valorMercadoBRL: Number(a.marketValue.toFixed(2)),
        pesoCarteiraPct: Number(a.weightPercent.toFixed(1)),
        rentabilidadePct: Number(a.gainPercent.toFixed(2)),
        tese: a.thesis,
      })),
    },
  });

  const handleSend = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text || sending) return;

    setErrorMsg(null);
    setSending(true);
    setInput('');

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    onAppendMessages([userMsg]);

    const res = await sendCopilotMessage({
      message: text,
      history: [...history, userMsg].slice(-10),
      context: buildFinancialContext(),
    });

    setSending(false);

    if (res.error || !res.reply) {
      setErrorMsg(
        res.error ?? 'Não foi possível obter resposta do Copiloto IA.'
      );
      return;
    }

    const assistantMsg: ChatMessage = {
      id: `msg-a-${Date.now()}`,
      role: 'assistant',
      content: res.reply,
      timestamp: new Date().toISOString(),
    };
    onAppendMessages([assistantMsg]);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-148px)] min-h-[540px] rounded-xl bg-[#111114] border border-[#232329] overflow-hidden">
      {/* Context Summary Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#232329] bg-[#0E0E12]">
        <div>
          <h2 className="text-base font-semibold text-[#F4F4F5]">
            Copiloto Financeiro Contextual
          </h2>
          <div className="mt-0.5 text-xs text-zinc-400 tabular-nums">
            Contexto sincronizado: Carteira {formatBRL(portfolio.totalMarketValue)}{' '}
            · Saldo {formatBRL(cashflow.netBalance)} · Selic{' '}
            {formatPercent(macro.selicMeta)} · {portfolio.enrichedAssets.length}{' '}
            teses ativas
          </div>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C2C35] px-3 py-1.5 text-xs font-medium text-zinc-400 hover:bg-[#191920] hover:text-zinc-200 transition-colors whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Limpar conversa</span>
          </button>
        )}
      </div>

      {/* Messages Feed */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-6 py-6 space-y-5"
      >
        {history.length === 0 ? (
          <div className="h-full flex flex-col justify-center max-w-2xl mx-auto">
            <h3 className="text-lg font-semibold text-[#F4F4F5]">
              Como posso ajudar na sua estratégia hoje?
            </h3>
            <p className="mt-1.5 text-sm text-zinc-400 leading-relaxed">
              Todas as suas perguntas já incluem automaticamente seus gastos por
              categoria, metas, divisão da carteira, teses registradas e a taxa
              Selic atual do Banco Central.
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="rounded-lg border border-[#272730] bg-[#0B0B0E] p-4 text-left text-xs leading-relaxed text-zinc-300 hover:border-violet-500/60 hover:bg-[#15151C] transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-5">
            {history.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    isUser ? 'items-end' : 'items-start'
                  }`}
                >
                  <div className="text-[11px] text-zinc-500 mb-1">
                    {isUser ? 'Você' : 'Copiloto Ápice'}
                  </div>
                  <div
                    className={`rounded-xl px-4 py-3 text-sm max-w-[90%] ${
                      isUser
                        ? 'bg-violet-600 text-white'
                        : 'bg-[#17171D] border border-[#262630] text-zinc-300'
                    }`}
                  >
                    {isUser ? msg.content : renderSafeFormattedText(msg.content)}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-400" />
                <span>Analisando sua carteira e indicadores macro...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Error banner */}
      {errorMsg && (
        <div
          role="alert"
          className="mx-6 mb-3 flex items-start gap-2 rounded-lg bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="border-t border-[#232329] bg-[#0D0D11] p-4"
      >
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <label htmlFor="copilot-input" className="sr-only">
            Digite sua pergunta para o Copiloto Financeiro
          </label>
          <input
            id="copilot-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
            placeholder="Pergunte sobre sua carteira, gastos, renda fixa ou estratégia..."
            className="flex-1 rounded-lg bg-[#09090B] border border-[#2C2C35] px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Enviar mensagem ao Copiloto"
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Enviar</span>
          </button>
        </div>
      </form>
    </div>
  );
}
