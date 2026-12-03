/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { BrokerPortalView } from './components/BrokerPortalView';
import { PublicHomeView } from './components/PublicHomeView';
import { TradingSandbox } from './components/TradingSandbox';
import { BrokerSection, Language } from './types';

export default function App() {
  const [lang, setLang] = useState<Language>('bn');
  const [section, setSection] = useState<BrokerSection>('home');
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: BrokerSection; label: { bn: string; en: string } }[] = [
    { id: 'home', label: { bn: 'হোম ও মার্কেটস', en: 'Markets' } },
    { id: 'webtrader', label: { bn: 'ওয়েবট্রেডার', en: 'WebTrader' } },
    { id: 'client', label: { bn: 'ক্লায়েন্ট পোর্টাল', en: 'Client Portal' } },
    { id: 'admin', label: { bn: 'অ্যাডমিন CRM', en: 'Admin CRM' } },
  ];

  const navigate = (target: BrokerSection) => {
    setSection(target);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 3-Zone Top Navigation Bar */}
      <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            onClick={() => navigate('home')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            ApexFX Markets
          </button>

          {/* Zone 2: 4 Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-0.5 cursor-pointer ${
                    active
                      ? 'text-teal-700 border-b-2 border-teal-700'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label[lang]}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => navigate(section === 'client' ? 'webtrader' : 'client')}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {section === 'client'
                ? lang === 'bn'
                  ? 'ট্রেড শুরু করুন'
                  : 'Launch WebTrader'
                : lang === 'bn'
                ? 'অ্যাকাউন্ট খুলুন'
                : 'Open Account'}
            </button>

            <button
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle menu"
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileOpen && (
          <div className="md:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg cursor-pointer ${
                  section === item.id
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label[lang]}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {section === 'home' && (
          <PublicHomeView
            lang={lang}
            onLaunchWebTrader={() => navigate('webtrader')}
            onOpenAccount={() => navigate('client')}
          />
        )}
        {section === 'webtrader' && <TradingSandbox lang={lang} />}
        {(section === 'client' || section === 'admin') && (
          <BrokerPortalView
            lang={lang}
            mode={section}
            onModeChange={(nextMode) => navigate(nextMode)}
          />
        )}
      </main>

      {/* Quiet Footer with Language Switcher */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-900">ApexFX Markets</span>
            <span aria-hidden="true">·</span>
            <span>
              {lang === 'bn'
                ? 'ফরেক্স, গোল্ড ও সিএফডি ট্রেডিং প্ল্যাটফর্ম'
                : 'Forex, Metals & CFD Trading Platform'}
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              onClick={() => setLang('bn')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                lang === 'bn' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              বাংলা
            </button>
            <button
              onClick={() => setLang('en')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
