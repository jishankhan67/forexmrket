import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ShieldCheck,
  UserCheck,
  Wallet,
  KeyRound,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
} from 'lucide-react';
import { Language } from '../types';

interface BrokerPortalViewProps {
  lang: Language;
  mode: 'client' | 'admin';
  onModeChange: (mode: 'client' | 'admin') => void;
}

type PortalTab = 'client' | 'admin';
type KycStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';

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

export function BrokerPortalView({ lang, mode, onModeChange }: BrokerPortalViewProps) {
  const [tab, setTab] = useState<PortalTab>(mode);

  useEffect(() => {
    setTab(mode);
  }, [mode]);

  // Shared Client <-> Admin CRM State
  const [usdBalance, setUsdBalance] = useState<number>(2500);
  const [usdtBalance, setUsdtBalance] = useState<number>(1200);
  const [kycStatus, setKycStatus] = useState<KycStatus>('PENDING');
  const [kycDocType, setKycDocType] = useState<'NID' | 'PASSPORT'>('NID');
  const [kycDocNumber, setKycDocNumber] = useState<string>('BD-1996448210');

  const [accounts, setAccounts] = useState<Mt5Account[]>([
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
  ]);

  const [transactions, setTransactions] = useState<WalletTx[]>([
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
  ]);

  // Form States
  const [newPlan, setNewPlan] = useState<string>('Standard');
  const [newType, setNewType] = useState<'LIVE' | 'DEMO'>('LIVE');
  const [newLeverage, setNewLeverage] = useState<number>(200);
  const [createdCreds, setCreatedCreds] = useState<Mt5Account | null>(null);

  const [txType, setTxType] = useState<'DEPOSIT' | 'WITHDRAWAL'>('DEPOSIT');
  const [txCurrency, setTxCurrency] = useState<'USD' | 'USDT'>('USD');
  const [txAmount, setTxAmount] = useState<string>('250');
  const [txRail, setTxRail] = useState<string>('USDT TRC20');
  const [portalNotice, setPortalNotice] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const [maxBrokerLeverage, setMaxBrokerLeverage] = useState<number>(500);
  const [tickets, setTickets] = useState([
    { id: 'T-401', user: 'trader_rahim@mail.com', subject: 'MT5 Leverage Upgrade 1:500', open: true },
    { id: 'T-398', user: 'fx_sadia@mail.com', subject: 'USDT Deposit Confirmation', open: false },
  ]);

  const applyServerState = (data: {
    usdBalance?: number;
    usdtBalance?: number;
    kycStatus?: KycStatus;
    kycDocType?: 'NID' | 'PASSPORT';
    kycDocNumber?: string;
    maxBrokerLeverage?: number;
    accounts?: Mt5Account[];
    transactions?: WalletTx[];
    tickets?: { id: string; user: string; subject: string; open: boolean }[];
  }) => {
    if (typeof data.usdBalance === 'number') setUsdBalance(data.usdBalance);
    if (typeof data.usdtBalance === 'number') setUsdtBalance(data.usdtBalance);
    if (data.kycStatus) setKycStatus(data.kycStatus);
    if (data.kycDocType) setKycDocType(data.kycDocType);
    if (typeof data.kycDocNumber === 'string') setKycDocNumber(data.kycDocNumber);
    if (typeof data.maxBrokerLeverage === 'number') setMaxBrokerLeverage(data.maxBrokerLeverage);
    if (Array.isArray(data.accounts)) setAccounts(data.accounts);
    if (Array.isArray(data.transactions)) setTransactions(data.transactions);
    if (Array.isArray(data.tickets)) setTickets(data.tickets);
  };

  useEffect(() => {
    let active = true;
    fetch('/api/broker/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) applyServerState(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleCreateMt5 = async () => {
    setPortalNotice(null);
    try {
      const res = await fetch('/api/broker/mt5-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: newPlan, accountType: newType, leverage: newLeverage }),
      });
      if (res.ok) {
        const data = (await res.json()) as { account: Mt5Account; state: Parameters<typeof applyServerState>[0] };
        applyServerState(data.state);
        setCreatedCreds(data.account);
        return;
      }
    } catch {
      // Fall back cleanly if offline
    }
    const login = Math.floor(51000000 + Math.random() * 8999999);
    const created: Mt5Account = {
      id: `acc-${Date.now()}`,
      login,
      server: newType === 'LIVE' ? 'FXBroker-Live01' : 'FXBroker-Demo01',
      plan: newPlan,
      accountType: newType,
      leverage: Math.min(newLeverage, maxBrokerLeverage),
      balance: newType === 'DEMO' ? 10000 : 0,
      masterPass: `Fx#${Math.floor(1000 + Math.random() * 9000)}aB`,
    };
    setAccounts((prev) => [created, ...prev]);
    setCreatedCreds(created);
  };

  const handleSubmitWalletTx = async () => {
    setPortalNotice(null);
    const amt = Number(txAmount);
    if (Number.isNaN(amt) || amt <= 0) {
      setPortalNotice(lang === 'bn' ? 'সঠিক পরিমাণ লিখুন।' : 'Enter a valid amount.');
      return;
    }
    if (txType === 'WITHDRAWAL') {
      const avail = txCurrency === 'USD' ? usdBalance : usdtBalance;
      if (amt > avail) {
        setPortalNotice(
          lang === 'bn'
            ? `ওয়ালেটে পর্যাপ্ত ${txCurrency} ব্যালেন্স নেই।`
            : `Insufficient ${txCurrency} wallet balance.`
        );
        return;
      }
    }

    try {
      const res = await fetch('/api/broker/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: txType, currency: txCurrency, amount: amt, rail: txRail }),
      });
      if (res.ok) {
        const data = (await res.json()) as { transaction: WalletTx; state: Parameters<typeof applyServerState>[0] };
        applyServerState(data.state);
        setPortalNotice(
          lang === 'bn'
            ? `${data.transaction.id} তৈরি হয়েছে — এখন "অ্যাডমিন ও CRM" ট্যাব থেকে অ্যাপ্রুভ করে দেখুন!`
            : `${data.transaction.id} queued — switch to Admin CRM tab to approve and settle the ledger.`
        );
        return;
      }
    } catch {
      // Offline fallback
    }

    const newTx: WalletTx = {
      id: `TX-${Math.floor(9100 + Math.random() * 899)}`,
      type: txType,
      currency: txCurrency,
      amount: amt,
      rail: txRail,
      status: 'PENDING',
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
    };
    setTransactions((prev) => [newTx, ...prev]);
  };

  const handleAdminReviewTx = async (txId: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      const res = await fetch(`/api/broker/transactions/${txId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });
      if (res.ok) {
        const state = await res.json();
        applyServerState(state);
        return;
      }
    } catch {
      // Offline fallback
    }

    const target = transactions.find((t) => t.id === txId);
    if (!target || target.status !== 'PENDING') return;
    setTransactions((prev) =>
      prev.map((t) => (t.id === txId ? { ...t, status: decision } : t))
    );
    if (decision === 'APPROVED') {
      const delta = target.type === 'DEPOSIT' ? target.amount : -target.amount;
      if (target.currency === 'USD') {
        setUsdBalance((b) => Math.max(0, Number((b + delta).toFixed(2))));
      } else {
        setUsdtBalance((b) => Math.max(0, Number((b + delta).toFixed(2))));
      }
    }
  };

  const handleSubmitKyc = async () => {
    if (!kycDocNumber.trim()) return;
    try {
      const res = await fetch('/api/broker/kyc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ docType: kycDocType, docNumber: kycDocNumber }),
      });
      if (res.ok) {
        applyServerState(await res.json());
        return;
      }
    } catch {
      // Fallback
    }
    setKycStatus('PENDING');
  };

  const handleAdminReviewKyc = async (status: 'APPROVED' | 'REJECTED') => {
    try {
      const res = await fetch('/api/broker/kyc', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        applyServerState(await res.json());
        return;
      }
    } catch {
      // Fallback
    }
    setKycStatus(status);
  };

  const handleLeverageCapChange = async (nextLev: number) => {
    setMaxBrokerLeverage(nextLev);
    try {
      const res = await fetch('/api/broker/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxBrokerLeverage: nextLev }),
      });
      if (res.ok) applyServerState(await res.json());
    } catch {
      // Ignore
    }
  };

  const handleToggleTicket = async (ticketId: string) => {
    try {
      const res = await fetch(`/api/broker/tickets/${ticketId}`, { method: 'PATCH' });
      if (res.ok) {
        applyServerState(await res.json());
        return;
      }
    } catch {
      // Fallback
    }
    setTickets((prev) =>
      prev.map((x) => (x.id === ticketId ? { ...x, open: !x.open } : x))
    );
  };

  const handleCopyReferral = async () => {
    try {
      await navigator.clipboard.writeText('https://yourbroker.com/?ib=PARTNER_8821');
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const renderStatusText = (status: string) => {
    if (status === 'APPROVED') {
      return (
        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Approved</span>
        </span>
      );
    }
    if (status === 'REJECTED') {
      return (
        <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
          <XCircle className="w-3.5 h-3.5" />
          <span>Rejected</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
        <Clock className="w-3.5 h-3.5" />
        <span>Pending</span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Module Switcher */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {tab === 'client'
              ? lang === 'bn'
                ? 'ক্লায়েন্ট পোর্টাল (ওয়ালেট, MT5 অ্যাকাউন্ট ও KYC)'
                : 'Client Trader Portal'
              : lang === 'bn'
              ? 'অ্যাডমিন ও CRM ব্যাকঅফিস'
              : 'Admin & Dealing Desk CRM'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            {tab === 'client'
              ? lang === 'bn'
                ? 'আপনার USD/USDT ওয়ালেট পরিচালনা করুন, নতুন MT5 Live/Demo অ্যাকাউন্ট খুলুন এবং KYC ভেরিফিকেশন সম্পন্ন করুন।'
                : 'Manage multi-currency wallets, open Live or Demo MT5 accounts, track KYC verification, and copy IB partner links.'
              : lang === 'bn'
              ? 'ক্লায়েন্টদের KYC আবেদন, ডিপোজিট/উইথড্রয়াল ট্রানজেকশন, লিভারেজ লিমিট এবং সাপোর্ট টিকিট নিয়ন্ত্রণ করুন।'
              : 'Approve KYC submissions, settle client deposit/withdrawal requests, adjust leverage caps, and manage support tickets.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          <button
            onClick={() => {
              setTab('client');
              onModeChange('client');
            }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'client' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'bn' ? 'ক্লায়েন্ট ড্যাশবোর্ড' : 'Client Portal'}
          </button>
          <button
            onClick={() => {
              setTab('admin');
              onModeChange('admin');
            }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'admin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'bn' ? 'অ্যাডমিন ও CRM' : 'Admin CRM'}
          </button>
        </div>
      </section>

      {/* TAB 1: CLIENT DASHBOARD */}
      {tab === 'client' && (
        <div className="space-y-6">
          {/* Wallets + KYC Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Wallet className="w-4 h-4 text-teal-700" />
                <span>USD Main Wallet</span>
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                ${usdBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-slate-500">Double-entry ACID ledger</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Wallet className="w-4 h-4 text-teal-700" />
                <span>USDT (TRC20 / ERC20) Wallet</span>
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                {usdtBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })} USDT
              </p>
              <p className="text-xs text-slate-500">Auto-credited via PSP Webhook</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-teal-700" />
                <span>{lang === 'bn' ? 'KYC ভেরিফিকেশন স্ট্যাটাস' : 'KYC Verification Status'}</span>
              </div>
              <div className="text-sm">{renderStatusText(kycStatus)}</div>
              <p className="text-xs text-slate-500 font-mono">
                {kycDocType} · {kycDocNumber}
              </p>
            </div>
          </div>

          {/* MT5 Account Creator + Wallet Transfer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Create MT5 Account */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <KeyRound className="w-4 h-4 text-teal-700" />
                <h2 className="text-base font-bold text-slate-900">
                  {lang === 'bn'
                    ? 'নতুন MT5 / WebTrader অ্যাকাউন্ট তৈরি'
                    : 'Open Live / Demo MT5 Account'}
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="block text-xs font-medium text-slate-600">Type</span>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as 'LIVE' | 'DEMO')}
                    className="w-full px-2.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="LIVE">LIVE</option>
                    <option value="DEMO">DEMO</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block text-xs font-medium text-slate-600">Plan</span>
                  <select
                    value={newPlan}
                    onChange={(e) => setNewPlan(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Standard">Standard</option>
                    <option value="Raw ECN">Raw ECN</option>
                    <option value="Pro Zero">Pro Zero</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block text-xs font-medium text-slate-600">
                    Leverage (Max 1:{maxBrokerLeverage})
                  </span>
                  <select
                    value={newLeverage}
                    onChange={(e) => setNewLeverage(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-xs font-mono font-semibold bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {[50, 100, 200, 500]
                      .filter((l) => l <= maxBrokerLeverage)
                      .map((l) => (
                        <option key={l} value={l}>
                          1:{l}
                        </option>
                      ))}
                  </select>
                </label>
              </div>

              <button
                onClick={handleCreateMt5}
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'অ্যাকাউন্ট জেনারেট করুন (MT5 API)' : 'Provision Trading Account'}
              </button>

              {createdCreds && (
                <div className="bg-slate-900 text-slate-100 rounded-lg p-4 space-y-1.5 text-xs font-mono">
                  <p className="text-emerald-400 font-semibold">
                    {lang === 'bn' ? 'নতুন MT5 ক্রেডেনশিয়াল তৈরি হয়েছে:' : 'Provisioned MT5 Credentials:'}
                  </p>
                  <p>Login: {createdCreds.login} · Server: {createdCreds.server}</p>
                  <p>Master Password: {createdCreds.masterPass} · Leverage: 1:{createdCreds.leverage}</p>
                </div>
              )}

              {/* Existing Accounts Table */}
              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2 px-3">MT5 Login</th>
                      <th className="py-2 px-3">Type / Plan</th>
                      <th className="py-2 px-3 text-right">Lev</th>
                      <th className="py-2 px-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                    {accounts.map((acc) => (
                      <tr key={acc.id}>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{acc.login}</td>
                        <td className="py-2.5 px-3 font-sans">
                          <span className={acc.accountType === 'LIVE' ? 'text-teal-700 font-semibold' : 'text-slate-600 font-semibold'}>
                            {acc.accountType}
                          </span>{' '}
                          · {acc.plan}
                        </td>
                        <td className="py-2.5 px-3 text-right">1:{acc.leverage}</td>
                        <td className="py-2.5 px-3 text-right">${acc.balance.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Deposit / Withdrawal + KYC + IB */}
            <div className="lg:col-span-6 space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-200">
                  {lang === 'bn' ? 'ডিপোজিট ও উইথড্রয়াল রিকোয়েস্ট' : 'Deposit & Withdrawal Flow'}
                </h2>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <select
                    value={txType}
                    onChange={(e) => setTxType(e.target.value as 'DEPOSIT' | 'WITHDRAWAL')}
                    className="px-2.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="DEPOSIT">Deposit</option>
                    <option value="WITHDRAWAL">Withdraw</option>
                  </select>
                  <select
                    value={txCurrency}
                    onChange={(e) => setTxCurrency(e.target.value as 'USD' | 'USDT')}
                    className="px-2.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="USD">USD</option>
                    <option value="USDT">USDT</option>
                  </select>
                  <select
                    value={txRail}
                    onChange={(e) => setTxRail(e.target.value)}
                    className="px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="USDT TRC20">USDT TRC20</option>
                    <option value="Visa / Card PSP">Card PSP</option>
                    <option value="Bank Wire">Bank Wire</option>
                  </select>
                  <input
                    type="number"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="px-2.5 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
                    placeholder="Amount"
                  />
                </div>

                {portalNotice && (
                  <p className="text-xs text-teal-900 bg-teal-50 border border-teal-200 rounded-lg p-3">
                    {portalNotice}
                  </p>
                )}

                <button
                  onClick={handleSubmitWalletTx}
                  className="w-full py-2 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'ট্রানজেকশন সাবমিট করুন' : 'Submit Transaction Request'}
                </button>

                {/* KYC Submit */}
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <p className="text-xs font-semibold text-slate-700">
                    {lang === 'bn' ? 'KYC ডকুমেন্ট সাবমিশন' : 'Submit KYC Verification'}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={kycDocType}
                      onChange={(e) => setKycDocType(e.target.value as 'NID' | 'PASSPORT')}
                      className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="NID">National ID (NID)</option>
                      <option value="PASSPORT">Passport</option>
                    </select>
                    <input
                      type="text"
                      value={kycDocNumber}
                      onChange={(e) => setKycDocNumber(e.target.value)}
                      className="flex-1 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
                    />
                    <button
                      onClick={handleSubmitKyc}
                      className="px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {lang === 'bn' ? 'KYC পাঠান' : 'Submit KYC'}
                    </button>
                  </div>
                </div>
              </div>

              {/* IB / Affiliate Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <Users className="w-4 h-4 text-teal-700" />
                    <span>{lang === 'bn' ? 'IB / অ্যাফিলিয়েট পার্টনার লিংক' : 'IB / Affiliate Referral'}</span>
                  </div>
                  <p className="text-xs font-mono text-slate-500">
                    https://yourbroker.com/?ib=PARTNER_8821 · $4.00/lot rebate
                  </p>
                </div>
                <button
                  onClick={handleCopyReferral}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedRef ? 'Copied' : 'Copy IB Link'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ADMIN & CRM BACKOFFICE */}
      {tab === 'admin' && (
        <div className="space-y-6">
          {/* KYC Approval Queue + Risk Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <UserCheck className="w-4 h-4 text-teal-700" />
                <h2 className="text-base font-bold text-slate-900">
                  {lang === 'bn' ? 'KYC অ্যাপ্রুভাল কিউ' : 'KYC Compliance Review Queue'}
                </h2>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900">
                    Demo Trader · {kycDocType} ({kycDocNumber})
                  </p>
                  <div className="text-xs">{renderStatusText(kycStatus)}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleAdminReviewKyc('APPROVED')}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => handleAdminReviewKyc('REJECTED')}
                    className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            </div>

            {/* Global Leverage & Support Tickets */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-200">
                {lang === 'bn' ? 'গ্লোবাল রিস্ক লিভারেজ ও সাপোর্ট টিকিট' : 'Risk Caps & Support Desk'}
              </h2>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">
                  {lang === 'bn' ? 'সর্বোচ্চ অনুমোদিত লিভারেজ:' : 'Max Allowed Leverage Cap:'}
                </span>
                <select
                  value={maxBrokerLeverage}
                  onChange={(e) => handleLeverageCapChange(Number(e.target.value))}
                  className="px-3 py-1.5 text-xs font-mono font-semibold bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value={100}>1:100</option>
                  <option value={200}>1:200</option>
                  <option value={500}>1:500</option>
                </select>
              </div>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {tickets.map((tk) => (
                  <div key={tk.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{tk.subject}</p>
                      <p className="text-slate-500 font-mono">{tk.id} · {tk.user}</p>
                    </div>
                    <button
                      onClick={() => handleToggleTicket(tk.id)}
                      className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                        tk.open
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {tk.open ? 'Resolve' : 'Resolved'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Admin Fund Transactions Control */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'bn' ? 'ফান্ড ট্রানজেকশন কন্ট্রোল (ডিপোজিট / উইথড্রয়াল)' : 'Deposit & Withdrawal Approval Queue'}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-3 px-4">TX ID</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Rail</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Admin Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-3 px-4 font-semibold text-slate-900">{tx.id}</td>
                      <td className="py-3 px-4 font-sans font-semibold">{tx.type}</td>
                      <td className="py-3 px-4 font-sans text-slate-600">{tx.rail}</td>
                      <td className="py-3 px-4 text-right font-semibold">
                        {tx.amount.toFixed(2)} {tx.currency}
                      </td>
                      <td className="py-3 px-4 font-sans">{renderStatusText(tx.status)}</td>
                      <td className="py-3 px-4 text-right font-sans">
                        {tx.status === 'PENDING' ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => handleAdminReviewTx(tx.id, 'APPROVED')}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleAdminReviewTx(tx.id, 'REJECTED')}
                              className="px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400">Settled</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
