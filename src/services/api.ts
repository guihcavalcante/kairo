import type {
  ChatMessage,
  MacroIndicators,
  MarketQuote,
} from '../types/finance';
import { DEFAULT_MACRO_INDICATORS } from '../data/seedData';

export interface QuotesApiResponse {
  quotes: Record<string, MarketQuote>;
  mode: 'authenticated' | 'public_fallback' | 'offline';
  warning: string | null;
  fetchedAt: string;
}

export interface HealthStatus {
  ok: boolean;
  geminiConfigured: boolean;
  serverBrapiConfigured: boolean;
}

export async function fetchMacroIndicators(
  forceRefresh = false
): Promise<MacroIndicators> {
  try {
    const url = forceRefresh ? '/api/macro/bcb?refresh=1' : '/api/macro/bcb';
    const res = await fetch(url);
    if (!res.ok) return DEFAULT_MACRO_INDICATORS;
    const data = (await res.json()) as MacroIndicators;
    if (typeof data.selicMeta !== 'number') return DEFAULT_MACRO_INDICATORS;
    return data;
  } catch {
    return DEFAULT_MACRO_INDICATORS;
  }
}

export async function fetchMarketQuotes(
  tickers: string[],
  brapiToken?: string
): Promise<QuotesApiResponse> {
  try {
    const uniqueTickers = Array.from(
      new Set(
        tickers
          .map((t) => t.trim().toUpperCase())
          .filter((t) => /^[A-Z0-9]{4,7}$/.test(t))
      )
    );
    const query =
      uniqueTickers.length > 0
        ? `?tickers=${encodeURIComponent(uniqueTickers.join(','))}`
        : '';

    const headers: Record<string, string> = {};
    if (brapiToken && brapiToken.trim()) {
      headers['x-brapi-token'] = brapiToken.trim();
    }

    const res = await fetch(`/api/market/quotes${query}`, { headers });
    if (!res.ok) {
      return {
        quotes: {},
        mode: 'offline',
        warning: 'Não foi possível consultar a brapi.dev no momento.',
        fetchedAt: new Date().toISOString(),
      };
    }
    return (await res.json()) as QuotesApiResponse;
  } catch {
    return {
      quotes: {},
      mode: 'offline',
      warning: 'Sem conexão com o serviço de cotações da B3.',
      fetchedAt: new Date().toISOString(),
    };
  }
}

export async function sendCopilotMessage(params: {
  message: string;
  history: ChatMessage[];
  context: Record<string, unknown>;
}): Promise<{ reply?: string; error?: string }> {
  try {
    const res = await fetch('/api/copilot/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: params.message,
        history: params.history.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        context: params.context,
      }),
    });

    const data = (await res.json()) as { reply?: string; error?: string };
    if (!res.ok) {
      return {
        error:
          data.error ??
          'Não foi possível processar sua mensagem com o Copiloto IA.',
      };
    }
    return { reply: data.reply };
  } catch {
    return {
      error: 'Falha de rede ao contatar o Copiloto IA. Verifique sua conexão.',
    };
  }
}

export async function fetchServerHealth(): Promise<HealthStatus> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) {
      return {
        ok: false,
        geminiConfigured: false,
        serverBrapiConfigured: false,
      };
    }
    return (await res.json()) as HealthStatus;
  } catch {
    return { ok: false, geminiConfigured: false, serverBrapiConfigured: false };
  }
}
