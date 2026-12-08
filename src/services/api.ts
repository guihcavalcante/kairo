import type {
  ChatMessage,
  MacroIndicators,
  MarketQuote,
} from '../types/finance';
import {
  DEFAULT_MACRO_INDICATORS,
  PUBLIC_BRAPI_TICKERS,
} from '../data/seedData';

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
  staticHost?: boolean;
}

const KNOWN_B3_NAMES: Record<string, string> = {
  PETR4: 'Petrobras PN',
  VALE3: 'Vale ON',
  ITUB4: 'Itaú Unibanco PN',
  MGLU3: 'Magazine Luiza ON',
  BBAS3: 'Banco do Brasil ON',
  WEGE3: 'WEG ON',
  BOVA11: 'iShares Ibovespa ETF',
  IVVB11: 'iShares S&P 500 ETF',
  MXRF11: 'Maxi Renda FII',
};

function getApiUrl(path: string): string {
  const base = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  return base ? `${base}${path}` : path;
}

async function tryJsonResponse<T>(res: Response): Promise<T | null> {
  if (!res.ok) return null;
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) return null;
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchBcbSeriesDirect(
  seriesCode: number
): Promise<{ valor: number; data: string } | null> {
  try {
    const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${seriesCode}/dados/ultimos/1?formato=json`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(6500),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as Array<{ data?: string; valor?: string }>;
    if (!Array.isArray(json) || json.length === 0) return null;
    const rawVal = Number(String(json[0].valor ?? '').replace(',', '.'));
    if (!Number.isFinite(rawVal)) return null;
    return { valor: rawVal, data: String(json[0].data ?? '') };
  } catch {
    return null;
  }
}

async function fetchMacroIndicatorsDirect(): Promise<MacroIndicators> {
  const [selicMetaRes, selicMonthlyRes, cdiRes, ipca12mRes] =
    await Promise.allSettled([
      fetchBcbSeriesDirect(432),
      fetchBcbSeriesDirect(4390),
      fetchBcbSeriesDirect(4389),
      fetchBcbSeriesDirect(13522),
    ]);

  const selicMeta =
    selicMetaRes.status === 'fulfilled' && selicMetaRes.value
      ? selicMetaRes.value.valor
      : null;
  const selicMonthly =
    selicMonthlyRes.status === 'fulfilled' && selicMonthlyRes.value
      ? selicMonthlyRes.value.valor
      : null;
  const cdiAnnual =
    cdiRes.status === 'fulfilled' && cdiRes.value ? cdiRes.value.valor : null;
  const ipca12m =
    ipca12mRes.status === 'fulfilled' && ipca12mRes.value
      ? ipca12mRes.value.valor
      : null;

  const isLive = selicMeta !== null || selicMonthly !== null;
  const resolvedSelic = selicMeta ?? DEFAULT_MACRO_INDICATORS.selicMeta;
  const resolvedCdi =
    cdiAnnual ?? Number(Math.max(0, resolvedSelic - 0.1).toFixed(2));
  const resolvedMonthly =
    selicMonthly ??
    Number(
      ((Math.pow(1 + resolvedSelic / 100, 1 / 12) - 1) * 100).toFixed(2)
    );
  const resolvedIpca = ipca12m ?? DEFAULT_MACRO_INDICATORS.ipcaAnnualEstimate;
  const referenceDate =
    (selicMetaRes.status === 'fulfilled' && selicMetaRes.value?.data) ||
    (selicMonthlyRes.status === 'fulfilled' && selicMonthlyRes.value?.data) ||
    'Referência BCB';

  return {
    selicMeta: resolvedSelic,
    selicMonthly: resolvedMonthly,
    cdiAnnual: resolvedCdi,
    ipcaAnnualEstimate: resolvedIpca,
    referenceDate,
    source: isLive ? 'bcb_live' : 'fallback',
    fetchedAt: new Date().toISOString(),
  };
}

async function fetchSingleBrapiDirect(
  ticker: string,
  token?: string
): Promise<{ quote?: MarketQuote; status?: number }> {
  const url = token
    ? `https://brapi.dev/api/quote/${encodeURIComponent(ticker)}?token=${encodeURIComponent(token)}`
    : `https://brapi.dev/api/quote/${encodeURIComponent(ticker)}`;

  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) return { status: res.status };

  const payload = (await res.json()) as {
    results?: Array<{
      symbol?: string;
      shortName?: string;
      longName?: string;
      regularMarketPrice?: number;
      regularMarketChange?: number;
      regularMarketChangePercent?: number;
      regularMarketDayHigh?: number;
      regularMarketDayLow?: number;
      regularMarketVolume?: number;
      currency?: string;
      regularMarketTime?: string;
    }>;
  };

  const item = payload?.results?.[0];
  if (!item || typeof item.regularMarketPrice !== 'number') {
    return { status: 404 };
  }

  const symbolUpper = String(item.symbol ?? ticker).toUpperCase();
  const rawShortName = String(item.shortName ?? item.longName ?? '').trim();
  const resolvedName =
    rawShortName && rawShortName.toUpperCase() !== symbolUpper
      ? rawShortName
      : (KNOWN_B3_NAMES[symbolUpper] ?? symbolUpper);

  return {
    quote: {
      symbol: symbolUpper,
      shortName: resolvedName,
      longName: item.longName ? String(item.longName) : undefined,
      regularMarketPrice: item.regularMarketPrice,
      regularMarketChange: Number(item.regularMarketChange ?? 0),
      regularMarketChangePercent: Number(item.regularMarketChangePercent ?? 0),
      regularMarketDayHigh:
        typeof item.regularMarketDayHigh === 'number'
          ? item.regularMarketDayHigh
          : undefined,
      regularMarketDayLow:
        typeof item.regularMarketDayLow === 'number'
          ? item.regularMarketDayLow
          : undefined,
      regularMarketVolume:
        typeof item.regularMarketVolume === 'number'
          ? item.regularMarketVolume
          : undefined,
      currency: String(item.currency ?? 'BRL'),
      updatedAt: String(item.regularMarketTime ?? new Date().toISOString()),
      isPublicFallback: !token,
    },
  };
}

async function fetchMarketQuotesDirect(
  uniqueTickers: string[],
  brapiToken?: string
): Promise<QuotesApiResponse> {
  const token = brapiToken?.trim() ?? '';
  const hasToken = token.length > 0;
  const tickersToFetch = hasToken
    ? uniqueTickers.length > 0
      ? uniqueTickers
      : PUBLIC_BRAPI_TICKERS
    : PUBLIC_BRAPI_TICKERS;

  const settled = await Promise.all(
    tickersToFetch.map((ticker) =>
      fetchSingleBrapiDirect(ticker, hasToken ? token : undefined)
        .then((r) => ({ ticker, ...r }))
        .catch(() => ({ ticker, status: 503 }))
    )
  );

  const quotes: Record<string, MarketQuote> = {};
  const failedTickers: string[] = [];
  let authRejected = false;
  let rateLimited = false;

  for (const item of settled) {
    if ('quote' in item && item.quote) {
      quotes[item.quote.symbol] = item.quote;
    } else {
      failedTickers.push(item.ticker);
      if (item.status === 401 || item.status === 403) authRejected = true;
      if (item.status === 429) rateLimited = true;
    }
  }

  if (hasToken && authRejected && Object.keys(quotes).length === 0) {
    const fallbackResults = await Promise.all(
      PUBLIC_BRAPI_TICKERS.map((t) =>
        fetchSingleBrapiDirect(t, undefined)
          .then((r) => r.quote)
          .catch(() => undefined)
      )
    );
    for (const q of fallbackResults) {
      if (q) quotes[q.symbol] = q;
    }
    return {
      quotes,
      mode: Object.keys(quotes).length > 0 ? 'public_fallback' : 'offline',
      warning:
        'Token brapi.dev recusado ou expirado. Exibindo cotações públicas (PETR4, VALE3, ITUB4, MGLU3).',
      fetchedAt: new Date().toISOString(),
    };
  }

  let warning: string | null = null;
  if (Object.keys(quotes).length === 0) {
    warning = rateLimited
      ? 'Limite de requisições da brapi.dev atingido temporariamente. Tente novamente em instantes.'
      : 'API da brapi.dev indisponível no momento. Exibindo valores de referência cadastrados.';
  } else if (!hasToken) {
    warning =
      'Modo público brapi.dev ativo (PETR4, VALE3, ITUB4, MGLU3). Adicione seu token gratuito em Configurações para buscar qualquer ativo da B3.';
  } else if (failedTickers.length > 0) {
    warning = `Alguns ativos não retornaram cotação ao vivo: ${failedTickers.join(', ')}.`;
  }

  return {
    quotes,
    mode:
      Object.keys(quotes).length === 0
        ? 'offline'
        : hasToken
          ? 'authenticated'
          : 'public_fallback',
    warning,
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchMacroIndicators(
  forceRefresh = false
): Promise<MacroIndicators> {
  // 1. Try local/hosted Express proxy first
  try {
    const url = getApiUrl(
      forceRefresh ? '/api/macro/bcb?refresh=1' : '/api/macro/bcb'
    );
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    const data = await tryJsonResponse<MacroIndicators>(res);
    if (data && typeof data.selicMeta === 'number') {
      return data;
    }
  } catch {
    // Fall through to direct browser fetch (GitHub Pages static hosting)
  }

  // 2. Static host fallback: fetch BCB SGS public JSON directly
  return fetchMacroIndicatorsDirect();
}

export async function fetchMarketQuotes(
  tickers: string[],
  brapiToken?: string
): Promise<QuotesApiResponse> {
  const uniqueTickers = Array.from(
    new Set(
      tickers
        .map((t) => t.trim().toUpperCase())
        .filter((t) => /^[A-Z0-9]{4,7}$/.test(t))
    )
  );

  // 1. Try local/hosted Express proxy first
  try {
    const query =
      uniqueTickers.length > 0
        ? `?tickers=${encodeURIComponent(uniqueTickers.join(','))}`
        : '';

    const headers: Record<string, string> = {};
    if (brapiToken && brapiToken.trim()) {
      headers['x-brapi-token'] = brapiToken.trim();
    }

    const res = await fetch(getApiUrl(`/api/market/quotes${query}`), {
      headers,
      signal: AbortSignal.timeout(5000),
    });
    const data = await tryJsonResponse<QuotesApiResponse>(res);
    if (data && data.quotes && typeof data.quotes === 'object') {
      return data;
    }
  } catch {
    // Fall through to direct browser fetch (GitHub Pages static hosting)
  }

  // 2. Static host fallback: fetch brapi.dev directly (CORS enabled)
  return fetchMarketQuotesDirect(uniqueTickers, brapiToken);
}

export async function sendCopilotMessage(params: {
  message: string;
  history: ChatMessage[];
  context: Record<string, unknown>;
}): Promise<{ reply?: string; error?: string }> {
  try {
    const res = await fetch(getApiUrl('/api/copilot/chat'), {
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

    const data = await tryJsonResponse<{ reply?: string; error?: string }>(res);
    if (!data) {
      if (res.status === 404 || res.status === 405) {
        return {
          error:
            'O Copiloto IA requer o servidor Node.js ativo (o GitHub Pages hospeda apenas arquivos estáticos). Para usar o Copiloto IA na nuvem, publique o server.ts (ex.: Cloud Run/Render) e defina VITE_API_BASE_URL no workflow do GitHub.',
        };
      }
      return {
        error: 'Não foi possível processar sua mensagem com o Copiloto IA.',
      };
    }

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
      error:
        'Não foi possível conectar ao servidor do Copiloto IA. Em hospedagem estática (GitHub Pages), defina VITE_API_BASE_URL apontando para o servidor Node.js.',
    };
  }
}

export async function fetchServerHealth(): Promise<HealthStatus> {
  try {
    const res = await fetch(getApiUrl('/api/health'), {
      signal: AbortSignal.timeout(3500),
    });
    const data = await tryJsonResponse<HealthStatus>(res);
    if (data) return { ...data, staticHost: false };
    return {
      ok: false,
      geminiConfigured: false,
      serverBrapiConfigured: false,
      staticHost: true,
    };
  } catch {
    return {
      ok: false,
      geminiConfigured: false,
      serverBrapiConfigured: false,
      staticHost: true,
    };
  }
}
