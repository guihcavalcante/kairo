import type {
  ChatMessage,
  MacroIndicators,
  MarketQuote,
} from '../types/finance';
import {
  DEFAULT_MACRO_INDICATORS,
  PUBLIC_BRAPI_TICKERS,
} from '../data/seedData';
import { buildKairoMentorSystemInstruction } from '../utils/copilotPrompt';

export interface QuotesApiResponse {
  quotes: Record<string, MarketQuote>;
  unavailableTickers: string[];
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

const GEMINI_DIRECT_MODEL = 'gemini-4-hydrogen';
const GEMINI_DIRECT_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_DIRECT_MODEL}:generateContent`;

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
  HGLG11: 'CSHG Logística FII',
  KNRI11: 'Kinea Renda Imobiliária FII',
  XPML11: 'XP Malls FII',
  TAEE11: 'Taesa Unit',
  BBSE3: 'BB Seguridade ON',
  SUZB3: 'Suzano ON',
};

function getApiUrl(path: string): string {
  const base = (import.meta.env.VITE_API_BASE_URL ?? '')
    .trim()
    .replace(/\/+$/, '');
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
      unavailableTickers: uniqueTickers.filter((t) => !quotes[t]),
      mode: Object.keys(quotes).length > 0 ? 'public_fallback' : 'offline',
      warning:
        'Token brapi.dev recusado ou expirado. Exibindo cotações públicas (PETR4, VALE3, ITUB4, MGLU3).',
      fetchedAt: new Date().toISOString(),
    };
  }

  const unavailableTickers = hasToken
    ? failedTickers
    : uniqueTickers.filter((t) => !PUBLIC_BRAPI_TICKERS.includes(t));

  let warning: string | null = null;
  if (Object.keys(quotes).length === 0) {
    warning = rateLimited
      ? 'Limite de requisições da brapi.dev atingido temporariamente. Tente novamente em instantes.'
      : 'API da brapi.dev indisponível no momento. Exibindo valores de referência cadastrados.';
  } else if (!hasToken) {
    warning =
      unavailableTickers.length > 0
        ? `Modo público ativo (PETR4, VALE3, ITUB4, MGLU3). Para cotação ao vivo de ${unavailableTickers.join(', ')}, adicione seu token gratuito da brapi.dev em Configurações.`
        : 'Modo público brapi.dev ativo (PETR4, VALE3, ITUB4, MGLU3). Adicione seu token gratuito em Configurações para buscar qualquer ativo da B3.';
  } else if (failedTickers.length > 0) {
    warning = `Alguns ativos não retornaram cotação ao vivo: ${failedTickers.join(', ')}.`;
  }

  return {
    quotes,
    unavailableTickers,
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
    // Static host fallback
  }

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
      return {
        ...data,
        unavailableTickers: Array.isArray(data.unavailableTickers)
          ? data.unavailableTickers
          : [],
      };
    }
  } catch {
    // Static host fallback
  }

  return fetchMarketQuotesDirect(uniqueTickers, brapiToken);
}

interface GeminiRestResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

function mapGeminiHttpError(status: number, rawMessage?: string): string {
  const msg = rawMessage ?? '';
  if (
    status === 400 &&
    (msg.includes('API_KEY_INVALID') || msg.toLowerCase().includes('api key'))
  ) {
    return 'Chave Gemini inválida. Verifique se copiou a chave completa no Google AI Studio e salve em Configurações.';
  }
  if (status === 401 || status === 403 || msg.includes('PERMISSION_DENIED')) {
    return 'Chave Gemini sem permissão ou revogada. Gere uma nova chave gratuita no Google AI Studio e atualize em Configurações.';
  }
  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return 'Limite temporário de requisições da sua chave Gemini atingido. Aguarde alguns segundos e tente novamente.';
  }
  return msg
    ? `Erro da API Gemini (${status}): ${msg.slice(0, 180)}`
    : `Erro de comunicação com a API Gemini (HTTP ${status}).`;
}

export async function testGeminiApiKey(
  apiKey: string
): Promise<{ ok: boolean; message: string }> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    return {
      ok: false,
      message: 'Cole sua chave GEMINI_API_KEY antes de testar.',
    };
  }

  try {
    const res = await fetch(GEMINI_DIRECT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': trimmed,
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: 'Responda apenas: Kairo conectado.' }],
          },
        ],
      }),
      signal: AbortSignal.timeout(12000),
    });

    const data = (await res.json().catch(() => null)) as
      | GeminiRestResponse
      | null;

    if (!res.ok) {
      return {
        ok: false,
        message: mapGeminiHttpError(res.status, data?.error?.message),
      };
    }

    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim();

    if (!reply) {
      return {
        ok: false,
        message: 'Conexão estabelecida, mas o modelo retornou resposta vazia.',
      };
    }

    return {
      ok: true,
      message:
        'Conexão confirmada! Seu Copiloto Kairo está pronto para rodar direto do navegador.',
    };
  } catch {
    return {
      ok: false,
      message:
        'Não foi possível alcançar a API do Gemini. Verifique sua conexão com a internet.',
    };
  }
}

async function sendCopilotMessageDirectBrowser(params: {
  apiKey: string;
  message: string;
  history: ChatMessage[];
  context: Record<string, unknown>;
}): Promise<{ reply?: string; error?: string; provider?: 'browser_key' }> {
  const systemInstructionText = buildKairoMentorSystemInstruction(
    params.context
  );
  const safeHistory = params.history.slice(-10).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content.slice(0, 3000) }],
  }));

  try {
    const res = await fetch(GEMINI_DIRECT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': params.apiKey.trim(),
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstructionText }],
        },
        contents: [
          ...safeHistory,
          {
            role: 'user',
            parts: [{ text: params.message.slice(0, 3000) }],
          },
        ],
      }),
      signal: AbortSignal.timeout(25000),
    });

    const data = (await res.json().catch(() => null)) as
      | GeminiRestResponse
      | null;

    if (!res.ok) {
      return {
        error: mapGeminiHttpError(res.status, data?.error?.message),
      };
    }

    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim();

    if (!reply) {
      return {
        error: 'O Copiloto Kairo retornou uma resposta vazia. Tente reformular.',
      };
    }

    return { reply, provider: 'browser_key' };
  } catch {
    return {
      error:
        'Falha ao conectar diretamente à API do Gemini. Verifique sua internet ou sua chave em Configurações.',
    };
  }
}

export async function sendCopilotMessage(params: {
  message: string;
  history: ChatMessage[];
  context: Record<string, unknown>;
  geminiApiKey?: string;
}): Promise<{
  reply?: string;
  error?: string;
  provider?: 'browser_key' | 'server_env';
}> {
  const userKey = params.geminiApiKey?.trim() ?? '';

  // Priority 1: User's personal GEMINI_API_KEY saved in browser localStorage
  // (works 100% statically on GitHub Pages without exposing keys in source code)
  if (userKey) {
    return sendCopilotMessageDirectBrowser({
      apiKey: userKey,
      message: params.message,
      history: params.history,
      context: params.context,
    });
  }

  // Priority 2: Fallback to Express server environment variable (AI Studio / local dev)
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
      return {
        error:
          'Nenhuma chave Gemini configurada neste navegador. Acesse Configurações > Chave Gemini API e cole sua chave pessoal gratuita para ativar o Copiloto Kairo no GitHub Pages.',
      };
    }

    if (!res.ok) {
      return {
        error:
          data.error ??
          'Não foi possível processar sua mensagem com o Copiloto Kairo.',
      };
    }
    return { reply: data.reply, provider: 'server_env' };
  } catch {
    return {
      error:
        'Nenhuma chave Gemini configurada neste navegador. Acesse Configurações > Chave Gemini API para colar sua chave pessoal e usar o Copiloto Kairo online.',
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
