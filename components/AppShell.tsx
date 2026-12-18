'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Brain,
  CalendarCheck2,
  LayoutDashboard,
  Menu,
  Settings,
  ShoppingBag,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useLanguage } from './LanguageProvider';
import type { SupportedLanguage } from '@/lib/db/types';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { language, setLanguage, t, shop } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: '/', label: t.nav.dashboard, icon: LayoutDashboard },
    { href: '/customers', label: t.nav.customers, icon: Users },
    { href: '/orders', label: t.nav.orders, icon: ShoppingBag },
    { href: '/khata', label: t.nav.khata, icon: BookOpen },
    { href: '/collections', label: t.nav.collections, icon: CalendarCheck2 },
    { href: '/deliveries', label: t.nav.deliveries, icon: Truck },
    { href: '/memory', label: t.nav.memory, icon: Brain },
    { href: '/settings', label: t.nav.settings, icon: Settings },
  ];

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#e4ebe6] px-4 py-5">
      <div>
        <Link href="/" className="flex items-center gap-3 px-2 pb-5 border-b border-[#e4ebe6]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#176b4b] text-white font-display font-extrabold text-base">
            PK
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold tracking-[1.4px] text-[#64736b] uppercase truncate">
              {shop.location}
            </div>
            <div className="font-display font-bold text-[16px] text-[#18251f] truncate" title={shop.name}>
              {t.appName}
            </div>
          </div>
        </Link>

        <nav className="mt-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#eef6f0] text-[#176b4b] font-semibold'
                    : 'text-[#526158] hover:bg-[#f7f9f6] hover:text-[#18251f]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#176b4b]' : 'text-[#64736b]'}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 rounded-xl border border-[#d5e9dc] bg-[#eef6f0] p-3.5 text-xs text-[#18251f]">
        <div className="font-semibold text-[#176b4b]">Studio1 Buildathon PS-02</div>
        <p className="mt-1 text-[11px] leading-relaxed text-[#526158]">
          Save → Return → Retrieve → Continue with isolated per-customer Geniffy memory.
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f7f9f6] text-[#18251f]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#18251f]/30 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full shadow-xl">
            <button
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-[#64736b] hover:bg-[#f7f9f6]"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#e4ebe6] bg-white/95 backdrop-blur px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg border border-[#e4ebe6] p-2 text-[#18251f] hover:bg-[#f7f9f6]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <div className="text-xs text-[#64736b] hidden sm:block">{t.tagline}</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-1.5 rounded-lg border border-[#e4ebe6] bg-[#f7f9f6] px-2 py-1">
              <span className="text-[11px] font-medium text-[#64736b] hidden sm:inline">
                {t.common.language}:
              </span>
              <select
                aria-label="Select interface language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="bg-transparent text-xs font-semibold text-[#18251f] outline-none cursor-pointer"
              >
                <option value="en">English</option>
                <option value="bn">বাংলা</option>
                <option value="hi">हिन्दी</option>
              </select>
            </div>

            <span className="inline-flex items-center rounded-full border border-[#d5e9dc] bg-[#eef6f0] px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#176b4b]">
              {t.testDataBadge}
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1320px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
