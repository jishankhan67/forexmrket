export type Language = 'bn' | 'en';

export type BrokerSection = 'home' | 'webtrader' | 'client' | 'admin';

export interface LocalizedText {
  bn: string;
  en: string;
}

export interface AccountPlan {
  id: string;
  name: string;
  minDeposit: string;
  spread: string;
  commission: string;
  leverage: string;
  execution: string;
  bestFor: LocalizedText;
}

export interface MarketInstrument {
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
}
