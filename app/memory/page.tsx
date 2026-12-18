'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  Edit3,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { CustomerSummary } from '@/lib/db/types';
import { useLanguage } from '@/components/LanguageProvider';

interface MemoryRecord {
  id: number;
  text: string;
  kind: string;
  status: string;
  learnedAt: string | null;
  category: string;
}

interface Snapshot {
  configured: boolean;
  available: boolean;
  shopSpace: string;
  customerId: string;
  summary: string;
  memories: MemoryRecord[];
  categorized: {
    frequentItems: MemoryRecord[];
    previousPurchases: MemoryRecord[];
    preferences: MemoryRecord[];
    paymentPromises: MemoryRecord[];
    payments: MemoryRecord[];
  };
  error?: string;
}

function MemoryContent() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const initialCustomerId = searchParams.get('customerId') || 'c-rina';

  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [correctionText, setCorrectionText] = useState('');
  const [newPreference, setNewPreference] = useState('');
  const [confirmForget, setConfirmForget] = useState(false);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function loadMemory(targetId: string) {
    setLoading(true);
    setError('');
    try {
      const [cRes, mRes] = await Promise.all([
        fetch('/api/customers', { cache: 'no-store' }),
        fetch(`/api/memory?customerId=${encodeURIComponent(targetId)}`, { cache: 'no-store' }),
      ]);
      const cJson = await cRes.json();
      const mJson = await mRes.json();
      if (cRes.ok) setCustomers(cJson.customers || []);
      if (mRes.ok) setSnapshot(mJson.snapshot);
      else throw new Error(mJson.error || 'Unable to load memory');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load customer memory');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMemory(customerId);
  }, [customerId]);

  async function handleCorrect(memoryId: number) {
    if (!correctionText.trim()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'correct',
          customerId,
          memoryId,
          correction: correctionText.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not correct memory');
      setEditingId(null);
      setCorrectionText('');
      setNotice(`Corrected memory #${memoryId} in Geniffy.`);
      await loadMemory(customerId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Correction failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddPreference(e: React.FormEvent) {
    e.preventDefault();
    if (!newPreference.trim()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'remember',
          customerId,
          category: 'preference',
          text: newPreference.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save preference');
      setNewPreference('');
      setNotice('Customer preference saved to Geniffy.');
      await loadMemory(customerId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleForget() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'forget', customerId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not forget customer memory');
      setConfirmForget(false);
      setNotice(`Cleared Geniffy memory for this customer (${json.deletedSources ?? 0} sources removed). Other customers are untouched.`);
      await loadMemory(customerId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Forget failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
            Geniffy Long-Term Memory
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#18251f] mt-0.5">
            {t.memoryTitle}
          </h1>
          <p className="text-xs text-[#64736b] mt-1">{t.memorySubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select customer for memory inspection"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="rounded-lg border border-[#e4ebe6] bg-white px-3 py-2 text-sm font-medium outline-none focus:border-[#176b4b]"
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.id})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => loadMemory(customerId)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4ebe6] bg-white px-3.5 py-2 text-xs font-semibold text-[#18251f] hover:bg-[#eef6f0]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Memory
          </button>
          <button
            type="button"
            onClick={() => setConfirmForget(true)}
            disabled={!snapshot?.configured || busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#f2cbc6] bg-white px-3.5 py-2 text-xs font-semibold text-[#a13529] hover:bg-[#fdf0ee] disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Forget Customer Memory
          </button>
        </div>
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

      {/* Transparency Box */}
      <div className="rounded-2xl border border-[#d5e9dc] bg-[#eef6f0] p-4 flex items-start gap-3">
        <ShieldCheck className="h-5 w-5 text-[#176b4b] shrink-0 mt-0.5" />
        <div className="text-xs text-[#18251f] space-y-1">
          <div className="font-bold">How ParaKhata stores & isolates customer memory</div>
          <p className="text-[#526158] leading-relaxed">
            Your shop uses a single Geniffy space (<code>{snapshot?.shopSpace || 'shop_para_demo'}</code>). Each
            customer’s confirmed orders, recorded payments, preferences, and payment promises are tagged with
            their unique customer label (<code>{customerId}</code>) so records never mix across customers.
            Unconfirmed AI drafts are never saved to long-term memory.
          </p>
        </div>
      </div>

      {/* Categorized Cards */}
      {snapshot && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { title: 'Frequently Ordered Items', list: snapshot.categorized.frequentItems },
              { title: 'Previous Purchases', list: snapshot.categorized.previousPurchases },
              { title: 'Customer Preferences', list: snapshot.categorized.preferences },
              { title: 'Saved Payment Promises', list: snapshot.categorized.paymentPromises },
            ].map((section) => (
              <div key={section.title} className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
                <h2 className="font-display text-base font-bold text-[#18251f] mb-3">
                  {section.title}
                </h2>
                {section.list.length === 0 ? (
                  <p className="text-xs text-[#64736b]">No records learned in this category yet.</p>
                ) : (
                  <ul className="space-y-2 text-xs text-[#18251f]">
                    {section.list.map((m) => (
                      <li key={m.id} className="rounded-lg border border-[#e4ebe6] bg-[#f7f9f6] p-2.5">
                        <span className="font-mono text-[10px] text-[#64736b] mr-1.5">#{m.id}</span>
                        {m.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          {/* Add Preference + Raw Context */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <form onSubmit={handleAddPreference} className="rounded-2xl border border-[#e4ebe6] bg-white p-5 space-y-3 h-fit">
              <h2 className="font-display text-base font-bold text-[#18251f]">
                Save Customer Preference
              </h2>
              <p className="text-[11px] text-[#64736b]">
                Record verified shopkeeper notes (e.g. preferred brand, packaging, or delivery time).
              </p>
              <textarea
                rows={3}
                value={newPreference}
                onChange={(e) => setNewPreference(e.target.value)}
                placeholder="e.g. Prefers Fortune mustard oil 1L pouch, evening delivery after 6 PM."
                className="w-full rounded-lg border border-[#e4ebe6] p-2.5 text-xs outline-none focus:border-[#176b4b]"
              />
              <button
                type="submit"
                disabled={!snapshot.configured || busy || !newPreference.trim()}
                className="w-full rounded-lg bg-[#176b4b] py-2 text-xs font-semibold text-white hover:bg-[#115239] disabled:opacity-50"
              >
                Save Preference to Memory
              </button>
            </form>

            <div className="lg:col-span-2 rounded-2xl border border-[#e4ebe6] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#18251f] flex items-center gap-2">
                  <Brain className="h-4 w-4 text-[#176b4b]" />
                  Geniffy Context & Editable Memory Facts
                </h2>
                <span className="text-[11px] text-[#64736b]">
                  {snapshot.configured ? (snapshot.available ? 'Connected' : 'Unavailable') : 'Not configured'}
                </span>
              </div>

              <pre className="whitespace-pre-wrap rounded-xl border border-[#e4ebe6] bg-[#f7f9f6] p-3.5 text-xs text-[#526158] max-h-48 overflow-auto font-sans">
                {snapshot.summary}
              </pre>

              <div className="space-y-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#64736b]">
                  Individual Memories ({snapshot.memories.length}) — Correct if inaccurate
                </h3>
                {snapshot.memories.length === 0 ? (
                  <p className="text-xs text-[#64736b]">No individual memories found for this customer.</p>
                ) : (
                  snapshot.memories.map((m) => (
                    <div key={m.id} className="rounded-xl border border-[#e4ebe6] p-3 text-xs space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[10px] text-[#64736b] mr-2">ID #{m.id}</span>
                          <span className="text-[#18251f]">{m.text}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(m.id);
                            setCorrectionText(m.text);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-[#e4ebe6] px-2 py-1 text-[11px] font-semibold text-[#526158] hover:text-[#176b4b] shrink-0"
                        >
                          <Edit3 className="h-3 w-3" /> Correct
                        </button>
                      </div>

                      {editingId === m.id && (
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            value={correctionText}
                            onChange={(e) => setCorrectionText(e.target.value)}
                            className="flex-1 rounded-lg border border-[#176b4b] px-2.5 py-1.5 text-xs outline-none"
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleCorrect(m.id)}
                              className="rounded-lg bg-[#176b4b] px-3 py-1.5 text-[11px] font-semibold text-white"
                            >
                              Save Correction
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg border border-[#e4ebe6] px-3 py-1.5 text-[11px] text-[#526158]"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Forget Confirmation */}
      {confirmForget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#18251f]/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#e4ebe6] p-6 shadow-xl">
            <h2 className="font-display text-lg font-bold text-[#18251f]">Forget Customer Memory?</h2>
            <p className="text-xs text-[#526158] mt-2 leading-relaxed">
              This will erase all Geniffy memories tagged to <strong>{customerId}</strong> inside the shop space.
              Local SQLite khata records and other customers’ memories will not be deleted.
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setConfirmForget(false)}
                className="rounded-lg border border-[#e4ebe6] px-4 py-2 text-xs font-semibold text-[#526158]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleForget}
                className="rounded-lg bg-[#a13529] px-4 py-2 text-xs font-semibold text-white"
              >
                {busy ? 'Clearing...' : 'Forget Memory'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MemoryPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-[#64736b]">Loading customer memory...</div>}>
      <MemoryContent />
    </Suspense>
  );
}
