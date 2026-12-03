import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

interface LiveQuote {
  symbol: string;
  name: string;
  group: 'Forex' | 'Commodities' | 'Indices' | 'Crypto';
  bid: number;
  ask: number;
  digits: number;
  standardSpread: string;
  ecnSpread: string;
  changePct: string;
  positive: boolean;
  hours: string;
  updatedAt: number;
}

interface Mt5Account {
  id: string;
  login: number;
  server: string;
  plan: string;
  accountType: 'LIVE' | 'DEMO';
  leverage: number;
  balance: number;
  masterPass: string;
}

interface WalletTx {
  id: string;
  type: 'DEPOSIT' | 'WITHDRAWAL';
  currency: 'USD' | 'USDT';
  amount: number;
  rail: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
}

interface SupportTicket {
  id: string;
  user: string;
  subject: string;
  open: boolean;
}

interface BrokerState {
  usdBalance: number;
  usdtBalance: number;
  kycStatus: 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
  kycDocType: 'NID' | 'PASSPORT';
  kycDocNumber: string;
  maxBrokerLeverage: number;
  accounts: Mt5Account[];
  transactions: WalletTx[];
  tickets: SupportTicket[];
  webtrader: {
    balance: number;
    positions: unknown[];
    history: unknown[];
  };
}

const DATA_DIR = path.resolve(__dirname, '.data');
const STATE_FILE = path.join(DATA_DIR, 'broker-state.json');

const DEFAULT_BROKER_STATE: BrokerState = {
  usdBalance: 2500,
  usdtBalance: 1200,
  kycStatus: 'PENDING',
  kycDocType: 'NID',
  kycDocNumber: 'BD-1996448210',
  maxBrokerLeverage: 500,
  accounts: [
    {
      id: 'acc-1',
      login: 50821401,
      server: 'FXBroker-Live01',
      plan: 'Raw ECN',
      accountType: 'LIVE',
      leverage: 200,
      balance: 1500,
      masterPass: 'Tr@de892x!',
    },
    {
      id: 'acc-2',
      login: 90114820,
      server: 'FXBroker-Demo01',
      plan: 'Demo Practice',
      accountType: 'DEMO',
      leverage: 500,
      balance: 10000,
      masterPass: 'DeM0#441z',
    },
  ],
  transactions: [
    {
      id: 'TX-9042',
      type: 'DEPOSIT',
      currency: 'USDT',
      amount: 500,
      rail: 'USDT TRC20',
      status: 'PENDING',
      createdAt: '21:14',
    },
    {
      id: 'TX-9038',
      type: 'DEPOSIT',
      currency: 'USD',
      amount: 2500,
      rail: 'Visa / Card PSP',
      status: 'APPROVED',
      createdAt: '18:05',
    },
  ],
  tickets: [
    { id: 'T-401', user: 'trader_rahim@mail.com', subject: 'MT5 Leverage Upgrade 1:500', open: true },
    { id: 'T-398', user: 'fx_sadia@mail.com', subject: 'USDT Deposit Confirmation', open: false },
  ],
  webtrader: {
    balance: 10000,
    positions: [],
    history: [],
  },
};

function loadState(): BrokerState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      return { ...DEFAULT_BROKER_STATE, ...(JSON.parse(raw) as Partial<BrokerState>) };
    }
  } catch {
    // Fall back to default state on parse error
  }
  return structuredClone(DEFAULT_BROKER_STATE);
}

function saveState(state: BrokerState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // Ignore disk write issues in read-only environments
  }
}

let brokerState: BrokerState = loadState();

// Baseline prices (updated dynamically by live upstream market data)
let quoteCache: Record<string, LiveQuote> = {
  'EUR/USD': {
    symbol: 'EUR/USD',
    name: 'Euro vs US Dollar',
    group: 'Forex',
    bid: 1.0842,
    ask: 1.08432,
    digits: 5,
    standardSpread: '1.2 pips',
    ecnSpread: '0.1 pips',
    changePct: '+0.18%',
    positive: true,
    hours: '24/5',
    updatedAt: Date.now(),
  },
  'GBP/USD': {
    symbol: 'GBP/USD',
    name: 'British Pound vs US Dollar',
    group: 'Forex',
    bid: 1.2685,
    ask: 1.26865,
    digits: 5,
    standardSpread: '1.5 pips',
    ecnSpread: '0.2 pips',
    changePct: '-0.09%',
    positive: false,
    hours: '24/5',
    updatedAt: Date.now(),
  },
  'USD/JPY': {
    symbol: 'USD/JPY',
    name: 'US Dollar vs Japanese Yen',
    group: 'Forex',
    bid: 150.42,
    ask: 150.434,
    digits: 3,
    standardSpread: '1.4 pips',
    ecnSpread: '0.2 pips',
    changePct: '+0.32%',
    positive: true,
    hours: '24/5',
    updatedAt: Date.now(),
  },
  'XAU/USD': {
    symbol: 'XAU/USD',
    name: 'Gold Spot vs US Dollar',
    group: 'Commodities',
    bid: 2642.5,
    ask: 2642.75,
    digits: 2,
    standardSpread: '2.5 pips',
    ecnSpread: '0.8 pips',
    changePct: '+0.54%',
    positive: true,
    hours: '23/5',
    updatedAt: Date.now(),
  },
  US30: {
    symbol: 'US30',
    name: 'Dow Jones Industrial 30',
    group: 'Indices',
    bid: 44710.2,
    ask: 44712.0,
    digits: 1,
    standardSpread: '1.8 pts',
    ecnSpread: '0.7 pts',
    changePct: '+0.19%',
    positive: true,
    hours: '23/5',
    updatedAt: Date.now(),
  },
  'BTC/USD': {
    symbol: 'BTC/USD',
    name: 'Bitcoin vs US Dollar',
    group: 'Crypto',
    bid: 56850.0,
    ask: 56874.0,
    digits: 1,
    standardSpread: '$24.0',
    ecnSpread: '$9.5',
    changePct: '+0.41%',
    positive: true,
    hours: '24/7',
    updatedAt: Date.now(),
  },
};

const sessionOpenPrices: Record<string, number> = {};
let lastUpstreamSync = 0;
let upstreamProviderName = 'Swissquote BBO + Coinbase Spot';

async function fetchSwissquoteInstrument(base: string, quote: string): Promise<{ bid: number; ask: number } | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(
      `https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/${base}/${quote}`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{
      spreadProfilePrices?: Array<{ bid?: number; ask?: number }>;
    }>;
    const profile = data?.[0]?.spreadProfilePrices?.[0];
    if (typeof profile?.bid === 'number' && typeof profile?.ask === 'number') {
      return { bid: profile.bid, ask: profile.ask };
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchCoinbaseBtc(): Promise<number | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch('https://api.coinbase.com/v2/prices/BTC-USD/spot', {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { amount?: string } };
    const price = Number(json?.data?.amount);
    return Number.isFinite(price) ? price : null;
  } catch {
    return null;
  }
}

async function fetchTwelveDataQuote(symbol: string, apiKey: string): Promise<number | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(
      `https://api.twelvedata.com/price?symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(apiKey)}`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);
    if (!res.ok) return null;
    const json = (await res.json()) as { price?: string };
    const price = Number(json?.price);
    return Number.isFinite(price) ? price : null;
  } catch {
    return null;
  }
}

function updateQuotePrice(symbol: string, bid: number, ask: number, pipUnit: number): void {
  const existing = quoteCache[symbol];
  if (!existing) return;
  if (!sessionOpenPrices[symbol]) {
    sessionOpenPrices[symbol] = bid;
  }
  const open = sessionOpenPrices[symbol];
  const pct = open > 0 ? ((bid - open) / open) * 100 : 0;
  const spreadPips = Math.max(0.1, (ask - bid) / pipUnit);

  quoteCache[symbol] = {
    ...existing,
    bid: Number(bid.toFixed(existing.digits)),
    ask: Number(ask.toFixed(existing.digits)),
    ecnSpread:
      existing.group === 'Crypto'
        ? `$${(ask - bid).toFixed(1)}`
        : `${spreadPips.toFixed(1)} pips`,
    changePct: `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`,
    positive: pct >= 0,
    updatedAt: Date.now(),
  };
}

async function refreshLiveMarkets(): Promise<void> {
  const now = Date.now();
  if (now - lastUpstreamSync < 2000) return;
  lastUpstreamSync = now;

  const twelveKey = process.env.TWELVE_DATA_API_KEY?.trim();
  if (twelveKey) {
    upstreamProviderName = 'Twelve Data Pro API';
    const [eur, gbp, jpy, xau, btc] = await Promise.all([
      fetchTwelveDataQuote('EUR/USD', twelveKey),
      fetchTwelveDataQuote('GBP/USD', twelveKey),
      fetchTwelveDataQuote('USD/JPY', twelveKey),
      fetchTwelveDataQuote('XAU/USD', twelveKey),
      fetchTwelveDataQuote('BTC/USD', twelveKey),
    ]);
    if (eur) updateQuotePrice('EUR/USD', eur, eur + 0.00012, 0.0001);
    if (gbp) updateQuotePrice('GBP/USD', gbp, gbp + 0.00015, 0.0001);
    if (jpy) updateQuotePrice('USD/JPY', jpy, jpy + 0.014, 0.01);
    if (xau) updateQuotePrice('XAU/USD', xau, xau + 0.25, 0.1);
    if (btc) updateQuotePrice('BTC/USD', btc, btc + 18, 1);
    return;
  }

  upstreamProviderName = 'Swissquote BBO + Coinbase Spot';
  const [eur, gbp, jpy, xau, btc] = await Promise.all([
    fetchSwissquoteInstrument('EUR', 'USD'),
    fetchSwissquoteInstrument('GBP', 'USD'),
    fetchSwissquoteInstrument('USD', 'JPY'),
    fetchSwissquoteInstrument('XAU', 'USD'),
    fetchCoinbaseBtc(),
  ]);

  if (eur) updateQuotePrice('EUR/USD', eur.bid, eur.ask, 0.0001);
  if (gbp) updateQuotePrice('GBP/USD', gbp.bid, gbp.ask, 0.0001);
  if (jpy) updateQuotePrice('USD/JPY', jpy.bid, jpy.ask, 0.01);
  if (xau) updateQuotePrice('XAU/USD', xau.bid, xau.ask, 0.1);
  if (btc) updateQuotePrice('BTC/USD', btc, btc + 14.5, 1);
}

// Background market refresh every 2.5s
setInterval(() => {
  void refreshLiveMarkets();
}, 2500);
void refreshLiveMarkets();

function buildCandlesFromSpot(symbolKey: string, tf: string) {
  const mappedKey =
    symbolKey === 'EURUSD'
      ? 'EUR/USD'
      : symbolKey === 'GBPUSD'
      ? 'GBP/USD'
      : symbolKey === 'USDJPY'
      ? 'USD/JPY'
      : 'XAU/USD';
  const quote = quoteCache[mappedKey] ?? quoteCache['EUR/USD'];
  const spot = (quote.bid + quote.ask) / 2;
  const digits = quote.digits;
  const stepVol =
    symbolKey === 'XAUUSD'
      ? 1.4
      : symbolKey === 'USDJPY'
      ? 0.045
      : 0.00035;
  const tfMult = tf === 'M1' ? 1 : tf === 'M5' ? 1.7 : tf === 'M15' ? 2.4 : 3.5;

  const count = 44;
  const candles: Array<{
    id: number;
    timeLabel: string;
    open: number;
    high: number;
    low: number;
    close: number;
  }> = [];

  // Walk backwards from live spot so final candle aligns tightly with live market price
  const closes: number[] = new Array(count);
  closes[count - 1] = spot;
  for (let i = count - 2; i >= 0; i--) {
    const wave = Math.sin(i * 0.42) * stepVol * 0.75 + Math.cos(i * 0.19) * stepVol * 0.45;
    closes[i] = Number((closes[i + 1] - wave).toFixed(digits));
  }

  const nowMs = Date.now();
  const tfMinutes = tf === 'M1' ? 1 : tf === 'M5' ? 5 : tf === 'M15' ? 15 : 60;

  for (let i = 0; i < count; i++) {
    const open = i === 0 ? closes[0] : closes[i - 1];
    const close = closes[i];
    const wickScale = stepVol * tfMult * 0.65;
    const high = Number((Math.max(open, close) + ((i % 3) + 0.5) * wickScale * 0.4).toFixed(digits));
    const low = Number((Math.min(open, close) - (((i + 1) % 3) + 0.5) * wickScale * 0.4).toFixed(digits));
    const barTime = new Date(nowMs - (count - 1 - i) * tfMinutes * 60_000);
    const hh = String(barTime.getHours()).padStart(2, '0');
    const mm = String(barTime.getMinutes()).padStart(2, '0');
    candles.push({ id: i, timeLabel: `${hh}:${mm}`, open, high, low, close });
  }
  return candles;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // 1. Live Market Quotes REST Endpoint
  app.get('/api/markets/live', async (_req, res) => {
    await refreshLiveMarkets();
    res.json({
      provider: upstreamProviderName,
      timestamp: Date.now(),
      quotes: Object.values(quoteCache),
    });
  });

  // 2. Live Market Quotes SSE Stream
  app.get('/api/markets/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const sendSnapshot = () => {
      const payload = JSON.stringify({
        provider: upstreamProviderName,
        timestamp: Date.now(),
        quotes: Object.values(quoteCache),
      });
      res.write(`data: ${payload}\n\n`);
    };

    sendSnapshot();
    const interval = setInterval(sendSnapshot, 2000);

    req.on('close', () => {
      clearInterval(interval);
    });
  });

  // 3. Historical + Live Anchored Candles
  app.get('/api/markets/candles', async (req, res) => {
    await refreshLiveMarkets();
    const symbol = String(req.query.symbol ?? 'EURUSD').toUpperCase();
    const tf = String(req.query.tf ?? 'M15').toUpperCase();
    res.json({
      symbol,
      timeframe: tf,
      candles: buildCandlesFromSpot(symbol, tf),
    });
  });

  // 4. Broker CRM & Ledger Persistence Endpoints
  app.get('/api/broker/state', (_req, res) => {
    res.json(brokerState);
  });

  app.post('/api/broker/mt5-accounts', (req, res) => {
    const { plan, accountType, leverage } = req.body as {
      plan?: string;
      accountType?: 'LIVE' | 'DEMO';
      leverage?: number;
    };
    const safeType = accountType === 'DEMO' ? 'DEMO' : 'LIVE';
    const safeLeverage = Math.min(Number(leverage) || 100, brokerState.maxBrokerLeverage);
    const login = Math.floor(51000000 + Math.random() * 8999999);
    const created: Mt5Account = {
      id: `acc-${Date.now()}`,
      login,
      server: safeType === 'LIVE' ? 'FXBroker-Live01' : 'FXBroker-Demo01',
      plan: String(plan || 'Standard'),
      accountType: safeType,
      leverage: safeLeverage,
      balance: safeType === 'DEMO' ? 10000 : 0,
      masterPass: `Fx#${Math.floor(1000 + Math.random() * 9000)}aB`,
    };
    brokerState = {
      ...brokerState,
      accounts: [created, ...brokerState.accounts],
    };
    saveState(brokerState);
    res.status(201).json({ account: created, state: brokerState });
  });

  app.post('/api/broker/transactions', (req, res) => {
    const { type, currency, amount, rail } = req.body as {
      type?: 'DEPOSIT' | 'WITHDRAWAL';
      currency?: 'USD' | 'USDT';
      amount?: number;
      rail?: string;
    };
    const numericAmt = Number(amount);
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      return res.status(400).json({ error: 'Invalid transaction amount' });
    }
    const safeCurrency = currency === 'USDT' ? 'USDT' : 'USD';
    const safeType = type === 'WITHDRAWAL' ? 'WITHDRAWAL' : 'DEPOSIT';

    if (safeType === 'WITHDRAWAL') {
      const available = safeCurrency === 'USD' ? brokerState.usdBalance : brokerState.usdtBalance;
      if (numericAmt > available) {
        return res.status(400).json({ error: `Insufficient ${safeCurrency} balance` });
      }
    }

    const tx: WalletTx = {
      id: `TX-${Math.floor(9100 + Math.random() * 899)}`,
      type: safeType,
      currency: safeCurrency,
      amount: numericAmt,
      rail: String(rail || 'USDT TRC20'),
      status: 'PENDING',
      createdAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    };
    brokerState = {
      ...brokerState,
      transactions: [tx, ...brokerState.transactions],
    };
    saveState(brokerState);
    return res.status(201).json({ transaction: tx, state: brokerState });
  });

  app.patch('/api/broker/transactions/:id', (req, res) => {
    const { id } = req.params;
    const { decision } = req.body as { decision?: 'APPROVED' | 'REJECTED' };
    if (decision !== 'APPROVED' && decision !== 'REJECTED') {
      return res.status(400).json({ error: 'Invalid decision' });
    }
    const target = brokerState.transactions.find((t) => t.id === id);
    if (!target || target.status !== 'PENDING') {
      return res.status(404).json({ error: 'Pending transaction not found' });
    }

    let usdBalance = brokerState.usdBalance;
    let usdtBalance = brokerState.usdtBalance;
    if (decision === 'APPROVED') {
      const delta = target.type === 'DEPOSIT' ? target.amount : -target.amount;
      if (target.currency === 'USD') {
        usdBalance = Math.max(0, Number((usdBalance + delta).toFixed(2)));
      } else {
        usdtBalance = Math.max(0, Number((usdtBalance + delta).toFixed(2)));
      }
    }

    brokerState = {
      ...brokerState,
      usdBalance,
      usdtBalance,
      transactions: brokerState.transactions.map((t) =>
        t.id === id ? { ...t, status: decision } : t
      ),
    };
    saveState(brokerState);
    return res.json(brokerState);
  });

  app.post('/api/broker/kyc', (req, res) => {
    const { docType, docNumber } = req.body as {
      docType?: 'NID' | 'PASSPORT';
      docNumber?: string;
    };
    if (!docNumber?.trim()) {
      return res.status(400).json({ error: 'Document number is required' });
    }
    brokerState = {
      ...brokerState,
      kycDocType: docType === 'PASSPORT' ? 'PASSPORT' : 'NID',
      kycDocNumber: docNumber.trim(),
      kycStatus: 'PENDING',
    };
    saveState(brokerState);
    return res.json(brokerState);
  });

  app.patch('/api/broker/kyc', (req, res) => {
    const { status } = req.body as { status?: 'APPROVED' | 'REJECTED' };
    if (status !== 'APPROVED' && status !== 'REJECTED') {
      return res.status(400).json({ error: 'Invalid KYC status' });
    }
    brokerState = { ...brokerState, kycStatus: status };
    saveState(brokerState);
    return res.json(brokerState);
  });

  app.patch('/api/broker/settings', (req, res) => {
    const { maxBrokerLeverage } = req.body as { maxBrokerLeverage?: number };
    const safeLev = Number(maxBrokerLeverage);
    if (safeLev === 100 || safeLev === 200 || safeLev === 500) {
      brokerState = { ...brokerState, maxBrokerLeverage: safeLev };
      saveState(brokerState);
    }
    return res.json(brokerState);
  });

  app.patch('/api/broker/tickets/:id', (req, res) => {
    const { id } = req.params;
    brokerState = {
      ...brokerState,
      tickets: brokerState.tickets.map((tk) =>
        tk.id === id ? { ...tk, open: !tk.open } : tk
      ),
    };
    saveState(brokerState);
    return res.json(brokerState);
  });

  app.post('/api/broker/webtrader/sync', (req, res) => {
    const { balance, positions, history } = req.body as {
      balance?: number;
      positions?: unknown[];
      history?: unknown[];
    };
    brokerState = {
      ...brokerState,
      webtrader: {
        balance: typeof balance === 'number' ? balance : brokerState.webtrader.balance,
        positions: Array.isArray(positions) ? positions : brokerState.webtrader.positions,
        history: Array.isArray(history) ? history : brokerState.webtrader.history,
      },
    };
    saveState(brokerState);
    return res.json({ ok: true });
  });

  // Vite Dev Middleware vs Production Static Dist
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ApexFX Markets server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
