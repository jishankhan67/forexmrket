import { useEffect, useState } from 'react';
import { ArrowRight, Calculator, Calendar, ShieldAlert } from 'lucide-react';
import { ACCOUNT_PLANS, ECONOMIC_EVENTS, MARKET_INSTRUMENTS } from '../data/brokerData';
import { Language, MarketInstrument } from '../types';

interface PublicHomeViewProps {
  lang: Language;
  onLaunchWebTrader: () => void;
  onOpenAccount: () => void;
}

export function PublicHomeView({
  lang,
  onLaunchWebTrader,
  onOpenAccount,
}: PublicHomeViewProps) {
  const [instruments, setInstruments] = useState<MarketInstrument[]>(MARKET_INSTRUMENTS);
  const [feedProvider, setFeedProvider] = useState<string>('Live Market Feed');
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [marketFilter, setMarketFilter] = useState<'ALL' | 'Forex' | 'Commodities' | 'Indices' | 'Crypto'>('ALL');
  const [legalTab, setLegalTab] = useState<'risk' | 'terms' | 'aml'>('risk');

  useEffect(() => {
    let active = true;

    fetch('/api/markets/live')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { provider?: string; timestamp?: number; quotes?: MarketInstrument[] } | null) => {
        if (!active || !data?.quotes?.length) return;
        setInstruments(data.quotes);
        if (data.provider) setFeedProvider(data.provider);
        if (data.timestamp) {
          setLastUpdated(new Date(data.timestamp).toLocaleTimeString([], { hour12: false }));
        }
      })
      .catch(() => {});

    const es = new EventSource('/api/markets/stream');
    es.onmessage = (event) => {
      if (!active) return;
      try {
        const data = JSON.parse(event.data) as {
          provider?: string;
          timestamp?: number;
          quotes?: MarketInstrument[];
        };
        if (data.quotes?.length) {
          setInstruments(data.quotes);
          if (data.provider) setFeedProvider(data.provider);
          if (data.timestamp) {
            setLastUpdated(new Date(data.timestamp).toLocaleTimeString([], { hour12: false }));
          }
        }
      } catch {
        // Ignore malformed SSE frame
      }
    };

    return () => {
      active = false;
      es.close();
    };
  }, []);

  // Interactive Pip & Margin Calculator State
  const [calcPair, setCalcPair] = useState<'EURUSD' | 'GBPUSD' | 'USDJPY' | 'XAUUSD'>('EURUSD');
  const [calcLots, setCalcLots] = useState<number>(0.5);
  const [calcLeverage, setCalcLeverage] = useState<number>(100);

  const liveBySymbol = new Map(instruments.map((i) => [i.symbol, i]));

  const pairPrices: Record<'EURUSD' | 'GBPUSD' | 'USDJPY' | 'XAUUSD', { price: number; contract: number; pip: number }> = {
    EURUSD: { price: liveBySymbol.get('EUR/USD')?.bid ?? 1.0842, contract: 100_000, pip: 0.0001 },
    GBPUSD: { price: liveBySymbol.get('GBP/USD')?.bid ?? 1.2685, contract: 100_000, pip: 0.0001 },
    USDJPY: { price: liveBySymbol.get('USD/JPY')?.bid ?? 150.42, contract: 100_000, pip: 0.01 },
    XAUUSD: { price: liveBySymbol.get('XAU/USD')?.bid ?? 2642.5, contract: 100, pip: 0.1 },
  };

  const selectedCalc = pairPrices[calcPair];
  const calcMargin =
    calcPair === 'USDJPY'
      ? (calcLots * selectedCalc.contract) / calcLeverage
      : (calcLots * selectedCalc.contract * selectedCalc.price) / calcLeverage;
  const calcPipValue =
    calcPair === 'USDJPY'
      ? ((selectedCalc.pip * selectedCalc.contract) / selectedCalc.price) * calcLots
      : selectedCalc.pip * selectedCalc.contract * calcLots;

  const filteredMarkets =
    marketFilter === 'ALL'
      ? instruments
      : instruments.filter((m) => m.group === marketFilter);

  return (
    <div className="space-y-12">
      {/* Live Market Ticker Strip */}
      <section className="bg-slate-950 text-slate-100 rounded-xl px-4 py-3 overflow-x-auto">
        <div className="flex items-center justify-between gap-6 min-w-max text-xs font-mono tabular-nums">
          {instruments.map((m) => (
            <div key={m.symbol} className="flex items-center gap-2.5">
              <span className="font-semibold text-white">{m.symbol}</span>
              <span className="text-slate-300">{m.bid.toFixed(m.digits)}</span>
              <span className={m.positive ? 'text-emerald-400' : 'text-red-400'}>
                {m.changePct}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-slate-200 rounded-2xl p-6 lg:p-10">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <p className="text-xs font-semibold text-teal-700 tracking-wide">
              {lang === 'bn'
                ? 'ইনস্টিটিউশনাল ফরেক্স, গোল্ড ও সিএফডি ব্রোকারেজ'
                : 'Institutional Forex, Metals & Index Brokerage'}
            </p>
            <h1 className="text-3xl lg:text-5xl font-bold text-slate-900 tracking-tight leading-tight text-balance">
              {lang === 'bn'
                ? 'র-স্প্রেড ও তাৎক্ষণিক এক্সিকিউশনে গ্লোবাল মার্কেটে ট্রেড করুন'
                : 'Trade global currency markets with raw spreads and fast execution'}
            </h1>
            <p className="text-sm lg:text-base text-slate-600 max-w-2xl leading-relaxed">
              {lang === 'bn'
                ? '০.০ পিপ থেকে ইসিএন স্প্রেড, তাৎক্ষণিক ইউএসডি/ইউএসডিটি ওয়ালেট ট্রান্সফার এবং ব্রাউজারেই ফুল ওয়েবট্রেডার ও এমটি৫ অ্যাকাউন্ট সুবিধা।'
                : 'Access Forex majors, Gold, Indices, and Crypto CFDs from 0.0 pip raw spreads with instant USD/USDT wallet funding and in-browser WebTrader execution.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={onOpenAccount}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{lang === 'bn' ? 'লাইভ অ্যাকাউন্ট খুলুন' : 'Open Trading Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onLaunchWebTrader}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{lang === 'bn' ? 'ওয়েবট্রেডার খুলুন' : 'Launch WebTrader'}</span>
            </button>
          </div>
        </div>

        {/* Right Hero Institutional Summary Card */}
        <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              {lang === 'bn' ? 'মূল ব্রোকার স্পেসিফিকেশন' : 'Execution & Funding Standards'}
            </h2>
            <div className="divide-y divide-slate-200 text-sm">
              <div className="py-3 flex justify-between">
                <span className="text-slate-600">{lang === 'bn' ? 'ন্যূনতম স্প্রেড' : 'Raw ECN Spread'}</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">0.0 pips</span>
              </div>
              <div className="py-3 flex justify-between">
                <span className="text-slate-600">{lang === 'bn' ? 'সর্বোচ্চ লিভারেজ' : 'Maximum Leverage'}</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">1:500</span>
              </div>
              <div className="py-3 flex justify-between">
                <span className="text-slate-600">{lang === 'bn' ? 'ন্যূনতম ডিপোজিট' : 'Minimum Deposit'}</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">$10 USD</span>
              </div>
              <div className="py-3 flex justify-between">
                <span className="text-slate-600">{lang === 'bn' ? 'ডিপোজিট/উইথড্রয়াল' : 'Funding Rails'}</span>
                <span className="font-mono font-bold text-slate-900">Card · Wire · USDT</span>
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            {lang === 'bn'
              ? 'নেগেটিভ ব্যালেন্স প্রোটেকশন ও অটোমেটিক ৫০% স্টপ-আউট গার্ড যুক্ত।'
              : 'Protected by automated negative balance protection and segregated ledger accounting.'}
          </p>
        </div>
      </section>

      {/* Markets & Live Spreads Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">
              {lang === 'bn' ? 'লাইভ মার্কেটস ও স্প্রেড' : 'Live Markets & Spreads'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              {feedProvider}
              {lastUpdated ? ` · Updated ${lastUpdated}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['ALL', 'Forex', 'Commodities', 'Indices', 'Crypto'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setMarketFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  marketFilter === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'ALL' ? (lang === 'bn' ? 'সব' : 'All') : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-5">Instrument</th>
                <th className="py-3 px-5 text-right">Bid</th>
                <th className="py-3 px-5 text-right">Ask</th>
                <th className="py-3 px-5 text-right">Standard</th>
                <th className="py-3 px-5 text-right">Raw ECN</th>
                <th className="py-3 px-5 text-right">24h Change</th>
                <th className="py-3 px-5 text-right">Trade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {filteredMarkets.map((m) => (
                <tr key={m.symbol} className="hover:bg-slate-50">
                  <td className="py-3.5 px-5 font-sans">
                    <span className="block font-mono font-bold text-slate-900">{m.symbol}</span>
                    <span className="block text-[11px] text-slate-500">{m.name}</span>
                  </td>
                  <td className="py-3.5 px-5 text-right">{m.bid.toFixed(m.digits)}</td>
                  <td className="py-3.5 px-5 text-right">{m.ask.toFixed(m.digits)}</td>
                  <td className="py-3.5 px-5 text-right">{m.standardSpread}</td>
                  <td className="py-3.5 px-5 text-right text-teal-700 font-semibold">
                    {m.ecnSpread}
                  </td>
                  <td
                    className={`py-3.5 px-5 text-right font-semibold ${
                      m.positive ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {m.changePct}
                  </td>
                  <td className="py-3.5 px-5 text-right font-sans">
                    <button
                      onClick={onLaunchWebTrader}
                      className="px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer"
                    >
                      {lang === 'bn' ? 'ট্রেড' : 'Trade'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Account Types Comparison */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-900">
            {lang === 'bn' ? 'ট্রেডিং অ্যাকাউন্টের ধরন' : 'Trading Account Types'}
          </h2>
          <p className="text-sm text-slate-600">
            {lang === 'bn'
              ? 'Standard, Raw ECN, Pro এবং Demo অ্যাকাউন্টের তুলনা।'
              : 'Compare minimum deposits, spreads, commissions, and leverage tiers.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ACCOUNT_PLANS.map((plan) => (
            <div
              key={plan.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-2">
                <p className="text-xs font-medium text-teal-700">{plan.bestFor[lang]}</p>
                <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {plan.minDeposit}
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100 space-y-2 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">Spread</span>
                  <span className="font-semibold text-slate-900">{plan.spread}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">Commission</span>
                  <span className="font-semibold text-slate-900">{plan.commission}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">Leverage</span>
                  <span className="font-semibold text-slate-900">{plan.leverage}</span>
                </div>
              </div>
              <button
                onClick={onOpenAccount}
                className="w-full py-2 px-3 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'অ্যাকাউন্ট খুলুন' : `Select ${plan.name}`}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Tools: Pip/Margin Calculator + Economic Calendar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pip & Margin Calculator */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <Calculator className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-bold text-slate-900">
              {lang === 'bn' ? 'পিপ ও মার্জিন ক্যালকুলেটর' : 'Pip & Margin Calculator'}
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="block text-xs text-slate-600">Pair</span>
              <select
                value={calcPair}
                onChange={(e) => setCalcPair(e.target.value as 'EURUSD' | 'GBPUSD' | 'USDJPY' | 'XAUUSD')}
                className="w-full px-2.5 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="EURUSD">EUR/USD</option>
                <option value="GBPUSD">GBP/USD</option>
                <option value="USDJPY">USD/JPY</option>
                <option value="XAUUSD">XAU/USD</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="block text-xs text-slate-600">Lots</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={calcLots}
                onChange={(e) => setCalcLots(Math.max(0.01, Number(e.target.value) || 0.01))}
                className="w-full px-2.5 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-xs text-slate-600">Leverage</span>
              <select
                value={calcLeverage}
                onChange={(e) => setCalcLeverage(Number(e.target.value))}
                className="w-full px-2.5 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
              >
                {[50, 100, 200, 500].map((l) => (
                  <option key={l} value={l}>
                    1:{l}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4 font-mono tabular-nums">
            <div>
              <p className="text-xs font-sans text-slate-500">
                {lang === 'bn' ? 'প্রয়োজনীয় মার্জিন' : 'Required Margin'}
              </p>
              <p className="text-lg font-bold text-slate-900 mt-1">${calcMargin.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-xs font-sans text-slate-500">
                {lang === 'bn' ? 'পিপ ভ্যালু' : 'Pip Value'}
              </p>
              <p className="text-lg font-bold text-teal-700 mt-1">${calcPipValue.toFixed(2)}</p>
            </div>
          </div>
        </div>

        {/* Economic Calendar */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-bold text-slate-900">
              {lang === 'bn' ? 'ইকোনমিক ক্যালেন্ডার (আজকের নিউজ)' : 'Economic Calendar'}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4">Time</th>
                  <th className="py-2.5 px-4">CCY</th>
                  <th className="py-2.5 px-4">Impact</th>
                  <th className="py-2.5 px-4">Event</th>
                  <th className="py-2.5 px-4 text-right">Forecast</th>
                  <th className="py-2.5 px-4 text-right">Previous</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {ECONOMIC_EVENTS.map((ev, idx) => (
                  <tr key={idx}>
                    <td className="py-3 px-4 text-slate-600">{ev.time}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{ev.currency}</td>
                    <td
                      className={`py-3 px-4 font-sans font-semibold ${
                        ev.impact === 'High' ? 'text-red-600' : 'text-amber-700'
                      }`}
                    >
                      {ev.impact}
                    </td>
                    <td className="py-3 px-4 font-sans text-slate-800">{ev.event}</td>
                    <td className="py-3 px-4 text-right">{ev.forecast}</td>
                    <td className="py-3 px-4 text-right text-slate-500">{ev.previous}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Legal & Risk Disclosure Footer */}
      <footer className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <ShieldAlert className="w-4 h-4 text-slate-600" />
            <span>{lang === 'bn' ? 'লিগ্যাল ও রিস্ক ডিসক্লোজার' : 'Legal & Compliance Disclosures'}</span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'risk', label: 'Risk Disclosure' },
                { id: 'terms', label: 'Terms & Conditions' },
                { id: 'aml', label: 'AML Policy' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setLegalTab(item.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  legalTab === item.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          {legalTab === 'risk' &&
            (lang === 'bn'
              ? 'ঝুঁকি সতর্কতা: ফরেক্স এবং সিএফডি মার্জিন ট্রেডিংয়ে উচ্চ ঝুঁকি রয়েছে এবং এটি সব বিনিয়োগকারীর জন্য উপযুক্ত নয়। লিভারেজ আপনার পক্ষে বা বিপক্ষে উভয় দিকেই কাজ করতে পারে।'
              : 'Risk Warning: Trading Forex and leveraged CFDs carries a high level of risk to your capital and may not be suitable for all investors. Ensure you fully understand the margin and stop-out rules before trading.')}
          {legalTab === 'terms' &&
            (lang === 'bn'
              ? 'অ্যাকাউন্টের শর্তাবলি: প্রতিটি লাইভ অ্যাকাউন্টে অবশ্যই KYC ভেরিফিকেশন সম্পন্ন হতে হবে এবং ১৮ বছরের কম বয়সী কারো জন্য ট্রেডিং অনুমোদিত নয়।'
              : 'Client Agreement: All live accounts require verified identity documentation (KYC), strict adherence to order execution policies, and minimum age verification of 18+.')}
          {legalTab === 'aml' &&
            (lang === 'bn'
              ? 'AML নীতি: সকল ডিপোজিট ও উইথড্রয়াল অবশ্যই ভেরিফাইড ক্লায়েন্টের নিজস্ব পেমেন্ট মেথডের মাধ্যমে সম্পন্ন হতে হবে। থার্ড-পার্টি ফান্ডিং সম্পূর্ণ নিষিদ্ধ।'
              : 'Anti-Money Laundering (AML): Deposits and withdrawals are strictly processed via verified first-party payment methods. Third-party transfers are prohibited and subject to compliance review.')}
        </p>
      </footer>
    </div>
  );
}
