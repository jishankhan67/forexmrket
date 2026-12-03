import { useEffect, useMemo, useState } from 'react';
import { Play, Pause, RotateCcw, TrendingUp, TrendingDown, Calculator } from 'lucide-react';
import { Language } from '../types';

interface TradingSandboxProps {
  lang: Language;
}

type SymbolCode = 'EURUSD' | 'GBPUSD' | 'USDJPY' | 'XAUUSD';
type Timeframe = 'M1' | 'M5' | 'M15' | 'H1';
type Side = 'BUY' | 'SELL';

interface PairConfig {
  code: SymbolCode;
  label: string;
  basePrice: number;
  pipSize: number;
  digits: number;
  contractSize: number;
  spreadPips: number;
  volatility: number;
}

interface Candle {
  id: number;
  timeLabel: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface Position {
  id: string;
  symbol: SymbolCode;
  side: Side;
  lots: number;
  leverage: number;
  openPrice: number;
  usedMargin: number;
  stopLoss: number | null;
  takeProfit: number | null;
  openedAt: string;
}

interface ClosedTrade {
  id: string;
  symbol: SymbolCode;
  side: Side;
  lots: number;
  openPrice: number;
  closePrice: number;
  pnl: number;
  reason: 'MANUAL' | 'STOP_LOSS' | 'TAKE_PROFIT' | 'STOP_OUT';
  closedAt: string;
}

const PAIRS: Record<SymbolCode, PairConfig> = {
  EURUSD: {
    code: 'EURUSD',
    label: 'EUR/USD',
    basePrice: 1.0842,
    pipSize: 0.0001,
    digits: 5,
    contractSize: 100_000,
    spreadPips: 1.2,
    volatility: 0.00035,
  },
  GBPUSD: {
    code: 'GBPUSD',
    label: 'GBP/USD',
    basePrice: 1.2685,
    pipSize: 0.0001,
    digits: 5,
    contractSize: 100_000,
    spreadPips: 1.5,
    volatility: 0.00045,
  },
  USDJPY: {
    code: 'USDJPY',
    label: 'USD/JPY',
    basePrice: 150.42,
    pipSize: 0.01,
    digits: 3,
    contractSize: 100_000,
    spreadPips: 1.4,
    volatility: 0.045,
  },
  XAUUSD: {
    code: 'XAUUSD',
    label: 'XAU/USD',
    basePrice: 2642.5,
    pipSize: 0.1,
    digits: 2,
    contractSize: 100,
    spreadPips: 2.5,
    volatility: 1.15,
  },
};

function generateInitialCandles(pair: PairConfig, tf: Timeframe): Candle[] {
  const count = 44;
  const tfMult = tf === 'M1' ? 1 : tf === 'M5' ? 1.8 : tf === 'M15' ? 2.6 : 3.8;
  const candles: Candle[] = [];
  let prevClose = pair.basePrice - pair.volatility * 6;
  const baseMin = 12 * 60;

  for (let i = 0; i < count; i++) {
    const drift = Math.sin(i * 0.35) * pair.volatility * 0.9 + (Math.random() - 0.47) * pair.volatility * tfMult;
    const open = prevClose;
    const close = Number((open + drift).toFixed(pair.digits));
    const wickUp = Math.random() * pair.volatility * 0.9 * tfMult;
    const wickDown = Math.random() * pair.volatility * 0.9 * tfMult;
    const high = Number((Math.max(open, close) + wickUp).toFixed(pair.digits));
    const low = Number((Math.min(open, close) - wickDown).toFixed(pair.digits));
    const totalMins = baseMin + i * (tf === 'M1' ? 1 : tf === 'M5' ? 5 : tf === 'M15' ? 15 : 60);
    const hh = String(Math.floor(totalMins / 60) % 24).padStart(2, '0');
    const mm = String(totalMins % 60).padStart(2, '0');
    candles.push({
      id: i,
      timeLabel: `${hh}:${mm}`,
      open,
      high,
      low,
      close,
    });
    prevClose = close;
  }
  return candles;
}

function calculateRequiredMargin(
  pair: PairConfig,
  lots: number,
  price: number,
  leverage: number
): number {
  if (pair.code === 'USDJPY') {
    return (lots * pair.contractSize) / leverage;
  }
  return (lots * pair.contractSize * price) / leverage;
}

function calculatePositionPnL(
  pos: Position,
  bid: number,
  ask: number
): number {
  const pair = PAIRS[pos.symbol];
  const closePrice = pos.side === 'BUY' ? bid : ask;
  const dir = pos.side === 'BUY' ? 1 : -1;
  if (pos.symbol === 'USDJPY') {
    return ((closePrice - pos.openPrice) * dir * pos.lots * pair.contractSize) / closePrice;
  }
  return (closePrice - pos.openPrice) * dir * pos.lots * pair.contractSize;
}

export function TradingSandbox({ lang }: TradingSandboxProps) {
  const [selectedSymbol, setSelectedSymbol] = useState<SymbolCode>('EURUSD');
  const [timeframe, setTimeframe] = useState<Timeframe>('M15');
  const [isStreaming, setIsStreaming] = useState(true);
  const [showFormulas, setShowFormulas] = useState(true);

  const [candlesByPair, setCandlesByPair] = useState<Record<SymbolCode, Candle[]>>(() => ({
    EURUSD: generateInitialCandles(PAIRS.EURUSD, 'M15'),
    GBPUSD: generateInitialCandles(PAIRS.GBPUSD, 'M15'),
    USDJPY: generateInitialCandles(PAIRS.USDJPY, 'M15'),
    XAUUSD: generateInitialCandles(PAIRS.XAUUSD, 'M15'),
  }));

  const [hoveredCandleIdx, setHoveredCandleIdx] = useState<number | null>(null);

  // Account State (hydrated & persisted via /api/broker)
  const [balance, setBalance] = useState<number>(10000);
  const [positions, setPositions] = useState<Position[]>([]);
  const [history, setHistory] = useState<ClosedTrade[]>([]);
  const [stateLoaded, setStateLoaded] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'open' | 'history'>('open');

  // Order Ticket State
  const [side, setSide] = useState<Side>('BUY');
  const [lots, setLots] = useState<number>(0.25);
  const [leverage, setLeverage] = useState<number>(100);
  const [slInput, setSlInput] = useState<string>('');
  const [tpInput, setTpInput] = useState<string>('');
  const [orderNotice, setOrderNotice] = useState<string | null>(null);

  const activePair = PAIRS[selectedSymbol];
  const activeCandles = candlesByPair[selectedSymbol];

  // Derive current Bid/Ask per symbol from latest candle close
  const quotes = useMemo(() => {
    const result = {} as Record<SymbolCode, { bid: number; ask: number }>;
    (Object.keys(PAIRS) as SymbolCode[]).forEach((code) => {
      const cfg = PAIRS[code];
      const list = candlesByPair[code];
      const mid = list[list.length - 1].close;
      const halfSpread = (cfg.spreadPips * cfg.pipSize) / 2;
      result[code] = {
        bid: Number((mid - halfSpread).toFixed(cfg.digits)),
        ask: Number((mid + halfSpread).toFixed(cfg.digits)),
      };
    });
    return result;
  }, [candlesByPair]);

  const currentQuote = quotes[selectedSymbol];

  // Hydrate WebTrader balance/positions/history from server once
  useEffect(() => {
    let active = true;
    fetch('/api/broker/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { webtrader?: { balance?: number; positions?: Position[]; history?: ClosedTrade[] } } | null) => {
        if (!active || !data?.webtrader) {
          setStateLoaded(true);
          return;
        }
        if (typeof data.webtrader.balance === 'number') setBalance(data.webtrader.balance);
        if (Array.isArray(data.webtrader.positions)) setPositions(data.webtrader.positions);
        if (Array.isArray(data.webtrader.history)) setHistory(data.webtrader.history);
        setStateLoaded(true);
      })
      .catch(() => {
        if (active) setStateLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Persist WebTrader state changes to Express backend
  useEffect(() => {
    if (!stateLoaded) return;
    fetch('/api/broker/webtrader/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ balance, positions, history }),
    }).catch(() => {});
  }, [balance, positions, history, stateLoaded]);

  // Hydrate candles anchored to real live spot price when symbol or timeframe changes
  useEffect(() => {
    let active = true;
    fetch(`/api/markets/candles?symbol=${selectedSymbol}&tf=${timeframe}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { candles?: Candle[] } | null) => {
        if (!active || !data?.candles?.length) return;
        setCandlesByPair((prev) => ({
          ...prev,
          [selectedSymbol]: data.candles!,
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedSymbol, timeframe]);

  // Regenerate chart candles smoothly when timeframe changes
  const handleTimeframeChange = (tf: Timeframe) => {
    setTimeframe(tf);
    setCandlesByPair((prev) => ({
      ...prev,
      [selectedSymbol]: generateInitialCandles(PAIRS[selectedSymbol], tf),
    }));
  };

  // Subscribe to live server SSE quote stream
  useEffect(() => {
    if (!isStreaming) return;
    let active = true;
    const es = new EventSource('/api/markets/stream');
    es.onmessage = (event) => {
      if (!active) return;
      try {
        const data = JSON.parse(event.data) as {
          quotes?: Array<{ symbol: string; bid: number; ask: number }>;
        };
        if (!data.quotes?.length) return;
        const mapByCode: Partial<Record<SymbolCode, number>> = {};
        for (const q of data.quotes) {
          if (q.symbol === 'EUR/USD') mapByCode.EURUSD = (q.bid + q.ask) / 2;
          if (q.symbol === 'GBP/USD') mapByCode.GBPUSD = (q.bid + q.ask) / 2;
          if (q.symbol === 'USD/JPY') mapByCode.USDJPY = (q.bid + q.ask) / 2;
          if (q.symbol === 'XAU/USD') mapByCode.XAUUSD = (q.bid + q.ask) / 2;
        }
        setCandlesByPair((prev) => {
          const next = { ...prev };
          (Object.keys(PAIRS) as SymbolCode[]).forEach((code) => {
            const liveMid = mapByCode[code];
            if (typeof liveMid !== 'number') return;
            const cfg = PAIRS[code];
            const arr = [...prev[code]];
            const last = { ...arr[arr.length - 1] };
            const rounded = Number(liveMid.toFixed(cfg.digits));
            last.close = rounded;
            last.high = Number(Math.max(last.high, rounded).toFixed(cfg.digits));
            last.low = Number(Math.min(last.low, rounded).toFixed(cfg.digits));
            arr[arr.length - 1] = last;
            next[code] = arr;
          });
          return next;
        });
      } catch {
        // Ignore parse issues
      }
    };
    return () => {
      active = false;
      es.close();
    };
  }, [isStreaming]);

  // Evaluate SL / TP & Stop-Out on every quote update
  useEffect(() => {
    if (positions.length === 0) return;

    const triggeredClosures: ClosedTrade[] = [];
    const remaining: Position[] = [];
    let pnlDelta = 0;

    for (const pos of positions) {
      const q = quotes[pos.symbol];
      const exitPrice = pos.side === 'BUY' ? q.bid : q.ask;
      let triggerReason: ClosedTrade['reason'] | null = null;

      if (pos.side === 'BUY') {
        if (pos.stopLoss !== null && exitPrice <= pos.stopLoss) triggerReason = 'STOP_LOSS';
        if (pos.takeProfit !== null && exitPrice >= pos.takeProfit) triggerReason = 'TAKE_PROFIT';
      } else {
        if (pos.stopLoss !== null && exitPrice >= pos.stopLoss) triggerReason = 'STOP_LOSS';
        if (pos.takeProfit !== null && exitPrice <= pos.takeProfit) triggerReason = 'TAKE_PROFIT';
      }

      if (triggerReason) {
        const pnl = calculatePositionPnL(pos, q.bid, q.ask);
        pnlDelta += pnl;
        triggeredClosures.push({
          id: pos.id,
          symbol: pos.symbol,
          side: pos.side,
          lots: pos.lots,
          openPrice: pos.openPrice,
          closePrice: exitPrice,
          pnl,
          reason: triggerReason,
          closedAt: new Date().toLocaleTimeString([], { hour12: false }),
        });
      } else {
        remaining.push(pos);
      }
    }

    if (triggeredClosures.length > 0) {
      setPositions(remaining);
      setBalance((b) => Number((b + pnlDelta).toFixed(2)));
      setHistory((h) => [...triggeredClosures, ...h]);
      return;
    }

    // Check 50% Stop-Out across open positions
    const totalUsedMargin = positions.reduce((acc, p) => acc + p.usedMargin, 0);
    const totalFloating = positions.reduce(
      (acc, p) => acc + calculatePositionPnL(p, quotes[p.symbol].bid, quotes[p.symbol].ask),
      0
    );
    const equity = balance + totalFloating;
    if (totalUsedMargin > 0 && (equity / totalUsedMargin) * 100 <= 50) {
      // Liquidate worst position
      let worstIdx = 0;
      let worstPnl = Infinity;
      positions.forEach((p, idx) => {
        const pnl = calculatePositionPnL(p, quotes[p.symbol].bid, quotes[p.symbol].ask);
        if (pnl < worstPnl) {
          worstPnl = pnl;
          worstIdx = idx;
        }
      });
      const liquidated = positions[worstIdx];
      const q = quotes[liquidated.symbol];
      const exitPrice = liquidated.side === 'BUY' ? q.bid : q.ask;
      setPositions((prev) => prev.filter((_, i) => i !== worstIdx));
      setBalance((b) => Number((b + worstPnl).toFixed(2)));
      setHistory((h) => [
        {
          id: liquidated.id,
          symbol: liquidated.symbol,
          side: liquidated.side,
          lots: liquidated.lots,
          openPrice: liquidated.openPrice,
          closePrice: exitPrice,
          pnl: worstPnl,
          reason: 'STOP_OUT',
          closedAt: new Date().toLocaleTimeString([], { hour12: false }),
        },
        ...h,
      ]);
      setOrderNotice(
        lang === 'bn'
          ? 'স্টপ-আউট (Margin Level <= 50%): সবচেয়ে বড় লসের পজিশন অটো-ক্লোজ হয়েছে।'
          : 'Stop-Out triggered (Margin Level <= 50%): worst position liquidated.'
      );
    }
  }, [quotes, positions, balance, lang]);

  // Derived Account Metrics
  const floatingPnL = useMemo(() => {
    return positions.reduce(
      (sum, pos) => sum + calculatePositionPnL(pos, quotes[pos.symbol].bid, quotes[pos.symbol].ask),
      0
    );
  }, [positions, quotes]);

  const usedMargin = useMemo(
    () => positions.reduce((sum, pos) => sum + pos.usedMargin, 0),
    [positions]
  );

  const equity = balance + floatingPnL;
  const freeMargin = equity - usedMargin;
  const marginLevel = usedMargin > 0 ? (equity / usedMargin) * 100 : null;

  // Order Ticket Preview Calculations
  const entryPricePreview = side === 'BUY' ? currentQuote.ask : currentQuote.bid;
  const requiredMarginPreview = calculateRequiredMargin(
    activePair,
    lots,
    entryPricePreview,
    leverage
  );
  const pipValuePerLot =
    activePair.code === 'USDJPY'
      ? (activePair.pipSize * activePair.contractSize) / entryPricePreview
      : activePair.pipSize * activePair.contractSize;
  const positionPipValue = pipValuePerLot * lots;

  const handlePlaceOrder = (orderSide: Side) => {
    setOrderNotice(null);
    const fillPrice = orderSide === 'BUY' ? currentQuote.ask : currentQuote.bid;
    const reqMargin = calculateRequiredMargin(activePair, lots, fillPrice, leverage);

    if (reqMargin > freeMargin) {
      setOrderNotice(
        lang === 'bn'
          ? `অপর্যাপ্ত Free Margin! প্রয়োজন $${reqMargin.toFixed(2)}, আছে $${freeMargin.toFixed(2)}।`
          : `Insufficient Free Margin: requires $${reqMargin.toFixed(2)}, available $${freeMargin.toFixed(2)}.`
      );
      return;
    }

    const parsedSL = slInput.trim() ? Number(slInput) : null;
    const parsedTP = tpInput.trim() ? Number(tpInput) : null;

    if (parsedSL !== null && Number.isNaN(parsedSL)) {
      setOrderNotice(lang === 'bn' ? 'সঠিক Stop Loss প্রাইস দিন।' : 'Enter a valid Stop Loss price.');
      return;
    }
    if (parsedTP !== null && Number.isNaN(parsedTP)) {
      setOrderNotice(lang === 'bn' ? 'সঠিক Take Profit প্রাইস দিন।' : 'Enter a valid Take Profit price.');
      return;
    }

    const newPos: Position = {
      id: `POS-${Math.floor(1000 + Math.random() * 9000)}`,
      symbol: selectedSymbol,
      side: orderSide,
      lots,
      leverage,
      openPrice: fillPrice,
      usedMargin: reqMargin,
      stopLoss: parsedSL,
      takeProfit: parsedTP,
      openedAt: new Date().toLocaleTimeString([], { hour12: false }),
    };

    setPositions((prev) => [newPos, ...prev]);
    setSlInput('');
    setTpInput('');
    setActiveTab('open');
  };

  const handleClosePosition = (pos: Position) => {
    const q = quotes[pos.symbol];
    const exitPrice = pos.side === 'BUY' ? q.bid : q.ask;
    const pnl = calculatePositionPnL(pos, q.bid, q.ask);

    setPositions((prev) => prev.filter((p) => p.id !== pos.id));
    setBalance((b) => Number((b + pnl).toFixed(2)));
    setHistory((h) => [
      {
        id: pos.id,
        symbol: pos.symbol,
        side: pos.side,
        lots: pos.lots,
        openPrice: pos.openPrice,
        closePrice: exitPrice,
        pnl,
        reason: 'MANUAL',
        closedAt: new Date().toLocaleTimeString([], { hour12: false }),
      },
      ...h,
    ]);
  };

  const handlePulseMarket = (pipDelta: number) => {
    setCandlesByPair((prev) => {
      const list = [...prev[selectedSymbol]];
      const last = { ...list[list.length - 1] };
      const move = pipDelta * activePair.pipSize;
      const newClose = Number((last.close + move).toFixed(activePair.digits));
      last.close = newClose;
      last.high = Number(Math.max(last.high, newClose).toFixed(activePair.digits));
      last.low = Number(Math.min(last.low, newClose).toFixed(activePair.digits));
      list[list.length - 1] = last;
      return { ...prev, [selectedSymbol]: list };
    });
  };

  const handleResetDemo = () => {
    setBalance(10000);
    setPositions([]);
    setHistory([]);
    setOrderNotice(null);
  };

  // Chart Geometry Calculation
  const chartWidth = 760;
  const chartHeight = 310;
  const padLeft = 14;
  const padRight = 74;
  const padTop = 18;
  const padBottom = 26;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const minLow = Math.min(...activeCandles.map((c) => c.low));
  const maxHigh = Math.max(...activeCandles.map((c) => c.high));
  const pricePad = (maxHigh - minLow) * 0.14 || activePair.pipSize * 10;
  const yMin = minLow - pricePad;
  const yMax = maxHigh + pricePad;

  const priceToY = (price: number) =>
    padTop + ((yMax - price) / (yMax - yMin)) * plotH;

  const candleStep = plotW / activeCandles.length;
  const candleBodyW = Math.max(4, Math.min(11, candleStep * 0.62));
  const hoveredCandle =
    hoveredCandleIdx !== null ? activeCandles[hoveredCandleIdx] : activeCandles[activeCandles.length - 1];

  const symbolOpenPositions = positions.filter((p) => p.symbol === selectedSymbol);

  return (
    <div className="space-y-6">
      {/* WebTrader Header Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-900">
            {lang === 'bn'
              ? 'ওয়েবট্রেডার টার্মিনাল (Account #90114820 · Demo $10,000)'
              : 'WebTrader Terminal (Account #90114820 · Demo $10,000)'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            {lang === 'bn'
              ? 'ক্যান্ডেলস্টিক চার্ট বিশ্লেষণ করুন এবং সরাসরি ব্রাউজার থেকেই Buy/Sell অর্ডার, Stop Loss ও Take Profit এক্সিকিউট করুন।'
              : 'Analyze real-time candlesticks and execute Market orders with Stop Loss, Take Profit, and automated margin protection.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => setIsStreaming((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isStreaming ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>
              {isStreaming
                ? lang === 'bn'
                  ? 'ফিড পজ করুন'
                  : 'Pause Feed'
                : lang === 'bn'
                ? 'ফিড চালু করুন'
                : 'Resume Feed'}
            </span>
          </button>
          <button
            onClick={() => handlePulseMarket(12)}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>+12 Pips</span>
          </button>
          <button
            onClick={() => handlePulseMarket(-12)}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <TrendingDown className="w-3.5 h-3.5" />
            <span>-12 Pips</span>
          </button>
          <button
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'অ্যাকাউন্ট রিসেট' : 'Reset $10k'}</span>
          </button>
        </div>
      </section>

      {/* Account Telemetry Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          {
            label: lang === 'bn' ? 'ব্যালেন্স (Balance)' : 'Balance',
            value: `$${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            tone: 'text-slate-900',
          },
          {
            label: lang === 'bn' ? 'ইকুইটি (Equity)' : 'Equity',
            value: `$${equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            tone: floatingPnL >= 0 ? 'text-emerald-700' : 'text-red-600',
          },
          {
            label: lang === 'bn' ? 'ব্যবহৃত মার্জিন (Used)' : 'Used Margin',
            value: `$${usedMargin.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            tone: 'text-slate-900',
          },
          {
            label: lang === 'bn' ? 'ফ্রি মার্জিন (Free)' : 'Free Margin',
            value: `$${freeMargin.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            tone: freeMargin > 0 ? 'text-slate-900' : 'text-red-600',
          },
          {
            label: lang === 'bn' ? 'মার্জিন লেভেল' : 'Margin Level',
            value: marginLevel === null ? '—' : `${marginLevel.toFixed(1)}%`,
            tone:
              marginLevel === null
                ? 'text-slate-500'
                : marginLevel <= 100
                ? 'text-amber-700'
                : 'text-emerald-700',
          },
        ].map((metric) => (
          <div
            key={metric.label}
            className="bg-white border border-slate-200 rounded-xl px-4 py-3.5"
          >
            <p className="text-xs text-slate-500">{metric.label}</p>
            <p className={`text-lg font-semibold font-mono tabular-nums mt-1 ${metric.tone}`}>
              {metric.value}
            </p>
          </div>
        ))}
      </section>

      {/* Main Chart + Order Ticket Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Chart Panel */}
        <div className="lg:col-span-8 bg-slate-950 border border-slate-800 rounded-xl overflow-hidden text-slate-100">
          {/* Chart Top Toolbar */}
          <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 rounded-lg">
              {(Object.keys(PAIRS) as SymbolCode[]).map((code) => (
                <button
                  key={code}
                  onClick={() => setSelectedSymbol(code)}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedSymbol === code
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {PAIRS[code].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg">
                {(['M1', 'M5', 'M15', 'H1'] as Timeframe[]).map((tf) => (
                  <button
                    key={tf}
                    onClick={() => handleTimeframeChange(tf)}
                    className={`px-2 py-1 text-xs font-mono rounded-md transition-colors cursor-pointer ${
                      timeframe === tf
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* OHLC Readout Strip */}
          <div className="px-4 py-2 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-slate-200 font-semibold">{activePair.label}</span>
              <span>O {hoveredCandle.open.toFixed(activePair.digits)}</span>
              <span>H {hoveredCandle.high.toFixed(activePair.digits)}</span>
              <span>L {hoveredCandle.low.toFixed(activePair.digits)}</span>
              <span>C {hoveredCandle.close.toFixed(activePair.digits)}</span>
            </div>
            <div className="flex items-center gap-3">
              <span>
                Bid <strong className="text-red-400">{currentQuote.bid.toFixed(activePair.digits)}</strong>
              </span>
              <span>
                Ask <strong className="text-emerald-400">{currentQuote.ask.toFixed(activePair.digits)}</strong>
              </span>
              <span className="text-slate-500">Spread {activePair.spreadPips}p</span>
            </div>
          </div>

          {/* SVG Candlestick Canvas */}
          <div className="p-2">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full h-auto select-none"
              onMouseLeave={() => setHoveredCandleIdx(null)}
            >
              {/* Horizontal Grid Lines & Price Labels */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padTop + ratio * plotH;
                const price = yMax - ratio * (yMax - yMin);
                return (
                  <g key={ratio}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartWidth - padRight}
                      y2={y}
                      stroke="#1e293b"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={chartWidth - padRight + 8}
                      y={y + 3}
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {price.toFixed(activePair.digits)}
                    </text>
                  </g>
                );
              })}

              {/* Open Position Price Lines (Entry / SL / TP) */}
              {symbolOpenPositions.map((pos) => (
                <g key={pos.id}>
                  <line
                    x1={padLeft}
                    y1={priceToY(pos.openPrice)}
                    x2={chartWidth - padRight}
                    y2={priceToY(pos.openPrice)}
                    stroke="#0d9488"
                    strokeWidth="1.2"
                    strokeDasharray="4 2"
                  />
                  {pos.stopLoss !== null &&
                    pos.stopLoss >= yMin &&
                    pos.stopLoss <= yMax && (
                      <line
                        x1={padLeft}
                        y1={priceToY(pos.stopLoss)}
                        x2={chartWidth - padRight}
                        y2={priceToY(pos.stopLoss)}
                        stroke="#ef4444"
                        strokeWidth="1"
                        strokeDasharray="2 2"
                      />
                    )}
                  {pos.takeProfit !== null &&
                    pos.takeProfit >= yMin &&
                    pos.takeProfit <= yMax && (
                      <line
                        x1={padLeft}
                        y1={priceToY(pos.takeProfit)}
                        x2={chartWidth - padRight}
                        y2={priceToY(pos.takeProfit)}
                        stroke="#22c55e"
                        strokeWidth="1"
                        strokeDasharray="2 2"
                      />
                    )}
                </g>
              ))}

              {/* Candles */}
              {activeCandles.map((c, idx) => {
                const xCenter = padLeft + idx * candleStep + candleStep / 2;
                const isBull = c.close >= c.open;
                const color = isBull ? '#16a34a' : '#dc2626';
                const yOpen = priceToY(c.open);
                const yClose = priceToY(c.close);
                const yHigh = priceToY(c.high);
                const yLow = priceToY(c.low);
                const bodyTop = Math.min(yOpen, yClose);
                const bodyHeight = Math.max(1.5, Math.abs(yClose - yOpen));

                return (
                  <g
                    key={c.id}
                    onMouseEnter={() => setHoveredCandleIdx(idx)}
                    className="cursor-crosshair"
                  >
                    <rect
                      x={padLeft + idx * candleStep}
                      y={padTop}
                      width={candleStep}
                      height={plotH}
                      fill="transparent"
                    />
                    <line
                      x1={xCenter}
                      y1={yHigh}
                      x2={xCenter}
                      y2={yLow}
                      stroke={color}
                      strokeWidth="1.3"
                    />
                    <rect
                      x={xCenter - candleBodyW / 2}
                      y={bodyTop}
                      width={candleBodyW}
                      height={bodyHeight}
                      fill={color}
                      rx="1"
                    />
                    {idx % 8 === 0 && (
                      <text
                        x={xCenter}
                        y={chartHeight - 7}
                        textAnchor="middle"
                        fill="#64748b"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {c.timeLabel}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Current Bid Price Line & Tag */}
              {(() => {
                const yBid = priceToY(currentQuote.bid);
                return (
                  <g>
                    <line
                      x1={padLeft}
                      y1={yBid}
                      x2={chartWidth - padRight}
                      y2={yBid}
                      stroke="#38bdf8"
                      strokeWidth="1"
                    />
                    <rect
                      x={chartWidth - padRight + 2}
                      y={yBid - 9}
                      width={68}
                      height={18}
                      fill="#0284c7"
                      rx="3"
                    />
                    <text
                      x={chartWidth - padRight + 36}
                      y={yBid + 3.5}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="10"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {currentQuote.bid.toFixed(activePair.digits)}
                    </text>
                  </g>
                );
              })()}
            </svg>
          </div>
        </div>

        {/* Order Execution Ticket */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              {lang === 'bn' ? 'অর্ডার টিকিট (Market Execution)' : 'Order Ticket (Market)'}
            </h2>
            <span className="text-xs font-mono text-slate-500">{activePair.label}</span>
          </div>

          {/* Bid / Ask Action Toggle */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setSide('SELL')}
              className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                side === 'SELL'
                  ? 'border-red-600 bg-red-50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <span className="block text-xs font-semibold text-red-700">SELL (Bid)</span>
              <span className="block text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {currentQuote.bid.toFixed(activePair.digits)}
              </span>
            </button>
            <button
              onClick={() => setSide('BUY')}
              className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                side === 'BUY'
                  ? 'border-emerald-600 bg-emerald-50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <span className="block text-xs font-semibold text-emerald-700">BUY (Ask)</span>
              <span className="block text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {currentQuote.ask.toFixed(activePair.digits)}
              </span>
            </button>
          </div>

          {/* Lot Size & Leverage */}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700">
                {lang === 'bn' ? 'লট সাইজ (Lots)' : 'Volume (Lots)'}
              </span>
              <select
                value={lots}
                onChange={(e) => setLots(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {[0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 2.0, 5.0].map((v) => (
                  <option key={v} value={v}>
                    {v.toFixed(2)}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700">
                {lang === 'bn' ? 'লিভারেজ' : 'Leverage'}
              </span>
              <select
                value={leverage}
                onChange={(e) => setLeverage(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {[50, 100, 200, 500].map((lev) => (
                  <option key={lev} value={lev}>
                    1:{lev}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Optional SL / TP */}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700">Stop Loss</span>
              <input
                type="text"
                value={slInput}
                onChange={(e) => setSlInput(e.target.value)}
                placeholder={
                  side === 'BUY'
                    ? (currentQuote.bid - 20 * activePair.pipSize).toFixed(activePair.digits)
                    : (currentQuote.ask + 20 * activePair.pipSize).toFixed(activePair.digits)
                }
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>

            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700">Take Profit</span>
              <input
                type="text"
                value={tpInput}
                onChange={(e) => setTpInput(e.target.value)}
                placeholder={
                  side === 'BUY'
                    ? (currentQuote.ask + 30 * activePair.pipSize).toFixed(activePair.digits)
                    : (currentQuote.bid - 30 * activePair.pipSize).toFixed(activePair.digits)
                }
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
          </div>

          {/* Live Pre-Trade Calculations */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2 text-xs font-mono tabular-nums">
            <div className="flex justify-between text-slate-600">
              <span>{lang === 'bn' ? 'প্রয়োজনীয় মার্জিন' : 'Required Margin'}</span>
              <span className="font-semibold text-slate-900">
                ${requiredMarginPreview.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{lang === 'bn' ? 'প্রতি পিপ ভ্যালু' : 'Value per Pip'}</span>
              <span className="font-semibold text-slate-900">
                ${positionPipValue.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{lang === 'bn' ? 'কন্ট্রাক্ট সাইজ' : 'Notional Units'}</span>
              <span className="font-semibold text-slate-900">
                {(lots * activePair.contractSize).toLocaleString()}
              </span>
            </div>
          </div>

          {orderNotice && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {orderNotice}
            </p>
          )}

          <button
            onClick={() => handlePlaceOrder(side)}
            className={`w-full py-2.5 px-4 text-sm font-semibold text-white rounded-lg transition-colors cursor-pointer ${
              side === 'BUY'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {side === 'BUY'
              ? `${lang === 'bn' ? 'Buy অর্ডার প্লেস করুন' : 'Place BUY Order'} @ ${currentQuote.ask.toFixed(activePair.digits)}`
              : `${lang === 'bn' ? 'Sell অর্ডার প্লেস করুন' : 'Place SELL Order'} @ ${currentQuote.bid.toFixed(activePair.digits)}`}
          </button>
        </div>
      </section>

      {/* Open Positions & History + Formula Inspector */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                onClick={() => setActiveTab('open')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'open'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'bn' ? `ওপেন পজিশন (${positions.length})` : `Open Positions (${positions.length})`}
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'bn' ? `ট্রেড হিস্ট্রি (${history.length})` : `Trade History (${history.length})`}
              </button>
            </div>
          </div>

          {activeTab === 'open' ? (
            positions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {lang === 'bn'
                  ? 'এখনো কোনো ওপেন পজিশন নেই। ডানের অর্ডার টিকিট থেকে একটি Buy বা Sell ট্রেড ওপেন করুন।'
                  : 'No open positions yet. Execute a Buy or Sell order in the ticket above to inspect live margin and PnL.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4">Pair</th>
                      <th className="py-2.5 px-4">Side</th>
                      <th className="py-2.5 px-4 text-right">Lots</th>
                      <th className="py-2.5 px-4 text-right">Entry</th>
                      <th className="py-2.5 px-4 text-right">Margin</th>
                      <th className="py-2.5 px-4 text-right">PnL (USD)</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs font-mono tabular-nums">
                    {positions.map((pos) => {
                      const q = quotes[pos.symbol];
                      const cfg = PAIRS[pos.symbol];
                      const pnl = calculatePositionPnL(pos, q.bid, q.ask);
                      return (
                        <tr key={pos.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-semibold text-slate-900">{cfg.label}</td>
                          <td
                            className={`py-3 px-4 font-semibold ${
                              pos.side === 'BUY' ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {pos.side}
                          </td>
                          <td className="py-3 px-4 text-right">{pos.lots.toFixed(2)}</td>
                          <td className="py-3 px-4 text-right">
                            {pos.openPrice.toFixed(cfg.digits)}
                          </td>
                          <td className="py-3 px-4 text-right">${pos.usedMargin.toFixed(2)}</td>
                          <td
                            className={`py-3 px-4 text-right font-semibold ${
                              pnl >= 0 ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {pnl >= 0 ? `+$${pnl.toFixed(2)}` : `-$${Math.abs(pnl).toFixed(2)}`}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => handleClosePosition(pos)}
                              className="px-2.5 py-1 text-xs font-sans font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
                            >
                              {lang === 'bn' ? 'ক্লোজ' : 'Close'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : history.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {lang === 'bn'
                ? 'ক্লোজ হওয়া ট্রেডের হিসাব এখানে দেখা যাবে।'
                : 'Closed positions and settled PnL records will appear here.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Pair</th>
                    <th className="py-2.5 px-4">Side</th>
                    <th className="py-2.5 px-4 text-right">Open</th>
                    <th className="py-2.5 px-4 text-right">Close</th>
                    <th className="py-2.5 px-4">Trigger</th>
                    <th className="py-2.5 px-4 text-right">Realized PnL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs font-mono tabular-nums">
                  {history.map((tr) => {
                    const cfg = PAIRS[tr.symbol];
                    return (
                      <tr key={tr.id}>
                        <td className="py-3 px-4 font-semibold text-slate-900">{cfg.label}</td>
                        <td className={tr.side === 'BUY' ? 'py-3 px-4 text-emerald-700' : 'py-3 px-4 text-red-600'}>
                          {tr.side}
                        </td>
                        <td className="py-3 px-4 text-right">{tr.openPrice.toFixed(cfg.digits)}</td>
                        <td className="py-3 px-4 text-right">{tr.closePrice.toFixed(cfg.digits)}</td>
                        <td className="py-3 px-4 text-slate-600">{tr.reason}</td>
                        <td
                          className={`py-3 px-4 text-right font-semibold ${
                            tr.pnl >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {tr.pnl >= 0 ? `+$${tr.pnl.toFixed(2)}` : `-$${Math.abs(tr.pnl).toFixed(2)}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Live Math & Formula Inspector */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">
                {lang === 'bn' ? 'মার্জিন ও স্টপ-আউট রিস্ক সারসংক্ষেপ' : 'Margin & Stop-Out Rules'}
              </h3>
            </div>
            <button
              onClick={() => setShowFormulas((v) => !v)}
              className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
            >
              {showFormulas ? (lang === 'bn' ? 'লুকান' : 'Hide') : lang === 'bn' ? 'দেখুন' : 'Show'}
            </button>
          </div>

          {showFormulas && (
            <div className="space-y-3 text-xs text-slate-700">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                <p className="font-semibold text-slate-900">1. Required Margin</p>
                <p className="font-mono text-slate-600">
                  (Lots × ContractSize × Price) / Leverage
                </p>
                <p className="font-mono text-teal-700 tabular-nums">
                  ({lots} × {activePair.contractSize.toLocaleString()} × {entryPricePreview.toFixed(activePair.digits)}) / {leverage} = ${requiredMarginPreview.toFixed(2)}
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                <p className="font-semibold text-slate-900">2. Equity & Margin Level</p>
                <p className="font-mono text-slate-600">
                  Equity = Balance + FloatingPnL
                </p>
                <p className="font-mono text-slate-600">
                  MarginLevel = (Equity / UsedMargin) × 100
                </p>
                <p className="font-mono text-teal-700 tabular-nums">
                  Equity: ${equity.toFixed(2)} · Level: {marginLevel ? `${marginLevel.toFixed(1)}%` : 'N/A'}
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                <p className="font-semibold text-slate-900">3. Stop-Out Rule</p>
                <p className="text-slate-600 leading-relaxed">
                  {lang === 'bn'
                    ? 'Margin Level ≤ 50% হলে রিস্ক ইঞ্জিন সবচেয়ে বেশি লসের ওপেন পজিশন অটোমেটিক ক্লোজ করে।'
                    : 'If Margin Level <= 50%, the Risk Engine liquidates the largest losing position immediately.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
