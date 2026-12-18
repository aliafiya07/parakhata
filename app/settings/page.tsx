'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw, Shield, Store } from 'lucide-react';
import type { Product, ShopConfig, SupportedLanguage } from '@/lib/db/types';
import { useLanguage } from '@/components/LanguageProvider';
import { formatINR } from '@/lib/format';

export default function SettingsPage() {
  const { setLanguage } = useLanguage();
  const [shop, setShop] = useState<ShopConfig | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [geniffyInfo, setGeniffyInfo] = useState<{ configured: boolean; shopSpace: string } | null>(null);

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [defaultLanguage, setDefaultLanguage] = useState<SupportedLanguage>('en');
  const [confirmReset, setConfirmReset] = useState(false);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function loadSettings() {
    try {
      const res = await fetch('/api/settings', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load settings');
      setShop(json.shop);
      setProducts(json.products || []);
      setGeniffyInfo(json.geniffy);
      setName(json.shop.name);
      setLocation(json.shop.location);
      setDefaultLanguage(json.shop.defaultLanguage);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load settings');
    }
  }

  useEffect(() => {
    loadSettings();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, location, defaultLanguage }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not update settings');
      setShop(json.shop);
      setLanguage(defaultLanguage);
      window.dispatchEvent(new Event('parakhata:shop-updated'));
      setNotice('Shop settings saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetDemo() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_demo' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not reset demo data');
      setConfirmReset(false);
      setNotice(json.message || 'Demo data reset.');
      await loadSettings();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Reset failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
          Configuration & Catalog
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[#18251f] mt-0.5">
          Shop Settings
        </h1>
      </div>

      {notice && (
        <div className="rounded-xl border border-[#d5e9dc] bg-[#eef6f0] px-4 py-3 text-xs font-medium text-[#176b4b] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#f2cbc6] bg-[#fdf0ee] px-4 py-3 text-xs font-medium text-[#a13529] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleSave} className="rounded-2xl border border-[#e4ebe6] bg-white p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#18251f] flex items-center gap-2">
            <Store className="h-5 w-5 text-[#176b4b]" />
            Shop Profile
          </h2>

          <div>
            <label className="block text-xs font-semibold text-[#526158] mb-1">Shop Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-sm outline-none focus:border-[#176b4b]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#526158] mb-1">Location</label>
            <input
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-sm outline-none focus:border-[#176b4b]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#526158] mb-1">Default Interface Language</label>
            <select
              value={defaultLanguage}
              onChange={(e) => setDefaultLanguage(e.target.value as SupportedLanguage)}
              className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-sm outline-none focus:border-[#176b4b]"
            >
              <option value="en">English</option>
              <option value="bn">Bengali (বাংলা)</option>
              <option value="hi">Hindi (हिन्दी)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={busy || !shop}
            className="rounded-lg bg-[#176b4b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#115239] disabled:opacity-50"
          >
            Save Shop Settings
          </button>
        </form>

        <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#18251f] flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#176b4b]" />
            Geniffy & Security Status
          </h2>

          <div className="rounded-xl border border-[#e4ebe6] bg-[#f7f9f6] p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#64736b]">Geniffy API Key</span>
              <span className={`font-bold ${geniffyInfo?.configured ? 'text-[#176b4b]' : 'text-[#946200]'}`}>
                {geniffyInfo?.configured ? 'Configured (Server-only)' : 'Not Configured (.env.local)'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64736b]">Shop Memory Space</span>
              <span className="font-mono font-semibold text-[#18251f]">
                {geniffyInfo?.shopSpace || 'shop_para_demo'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64736b]">Database Engine</span>
              <span className="font-semibold text-[#18251f]">SQLite (Repository-ready for PostgreSQL)</span>
            </div>
          </div>

          <div className="pt-2 border-t border-[#e4ebe6]">
            <h3 className="text-xs font-bold text-[#18251f]">Demo Reset</h3>
            <p className="text-[11px] text-[#64736b] mt-1">
              Restore the local SQLite database back to the seeded Studio1 Buildathon test state (Rina Das ₹700 order / ₹250 payment / ₹450 due).
            </p>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#f2cbc6] px-3.5 py-2 text-xs font-semibold text-[#a13529] hover:bg-[#fdf0ee]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Database
            </button>
          </div>
        </div>
      </div>

      {/* Product Catalog */}
      <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
        <h2 className="font-display text-lg font-bold text-[#18251f] mb-3">
          Multilingual Product Pricing Catalog
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#e4ebe6] text-[11px] font-bold uppercase tracking-wider text-[#64736b]">
                <th className="py-2.5 pr-4">Item (EN)</th>
                <th className="py-2.5 pr-4">Bengali (বাংলা)</th>
                <th className="py-2.5 pr-4">Hindi (हिन्दी)</th>
                <th className="py-2.5 pr-4">Unit</th>
                <th className="py-2.5 text-right">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4ebe6]">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-4 font-semibold capitalize text-[#18251f]">{p.name}</td>
                  <td className="py-2.5 pr-4 text-[#526158]">{p.bengaliName}</td>
                  <td className="py-2.5 pr-4 text-[#526158]">{p.hindiName}</td>
                  <td className="py-2.5 pr-4 text-[#64736b]">{p.unit}</td>
                  <td className="py-2.5 text-right font-bold text-[#18251f]">{formatINR(p.unitPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#18251f]/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#e4ebe6] p-6 shadow-xl">
            <h2 className="font-display text-lg font-bold text-[#18251f]">Reset Demo Database?</h2>
            <p className="text-xs text-[#526158] mt-2">
              This will restore SQLite test customers, orders, payments, and payment promises to the initial baseline.
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-[#e4ebe6] px-4 py-2 text-xs font-semibold text-[#526158]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleResetDemo}
                className="rounded-lg bg-[#a13529] px-4 py-2 text-xs font-semibold text-white"
              >
                {busy ? 'Resetting...' : 'Reset Database'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
