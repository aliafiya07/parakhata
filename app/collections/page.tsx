'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Copy,
  Plus,
} from 'lucide-react';
import type { CustomerSummary, PaymentPromise } from '@/lib/db/types';
import { formatINR, formatShortDate, statusBadgeClass } from '@/lib/format';

type PromiseFilter = 'all' | 'due_today' | 'overdue' | 'upcoming' | 'collected';

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function CollectionsPage() {
  const [promises, setPromises] = useState<PaymentPromise[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [filter, setFilter] = useState<PromiseFilter>('all');
  const [today] = useState(() => todayIso());

  const [customerId, setCustomerId] = useState('c-rina');
  const [amount, setAmount] = useState('450');
  const [promisedDate, setPromisedDate] = useState('2026-12-18');
  const [note, setNote] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function loadData() {
    try {
      const [pRes, cRes] = await Promise.all([
        fetch(`/api/promises?date=${today}`, { cache: 'no-store' }),
        fetch('/api/customers', { cache: 'no-store' }),
      ]);
      const pJson = await pRes.json();
      const cJson = await cRes.json();
      if (pRes.ok) setPromises(pJson.promises || []);
      if (cRes.ok) setCustomers(cJson.customers || []);
    } catch {
      setError('Failed to load payment promises.');
    }
  }

  useEffect(() => {
    loadData();
  }, [today]);

  async function handleCreatePromise(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/promises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId,
          amount: Number(amount),
          promisedDate,
          note: note.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save promise');
      setNotice(`Payment promise recorded for ${json.promise.customerName} (${formatShortDate(promisedDate)}).`);
      setNote('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save promise');
    } finally {
      setBusy(false);
    }
  }

  async function markCollected(pr: PaymentPromise) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const payRes = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: pr.customerId,
          amount: pr.amount,
          method: 'cash',
          idempotencyKey: `promise-collect-${pr.id}`,
          note: `Collected against promise ${pr.id}`,
        }),
      });
      const payJson = await payRes.json();
      if (!payRes.ok) throw new Error(payJson.error || 'Could not record payment');

      await fetch('/api/promises', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: pr.id, status: 'collected' }),
      });

      setNotice(`Collected ${formatINR(pr.amount)} from ${pr.customerName}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Collection update failed');
    } finally {
      setBusy(false);
    }
  }

  async function copyDraft(pr: PaymentPromise) {
    try {
      await navigator.clipboard.writeText(pr.reminderDraft);
      setCopiedId(pr.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setNotice('Copy to clipboard is unavailable in this browser context; you can select and copy the text manually.');
    }
  }

  const filtered = promises.filter((pr) => {
    if (filter === 'all') return true;
    if (filter === 'due_today') return (pr.status === 'pending' || pr.status === 'overdue') && pr.promisedDate === today;
    if (filter === 'overdue') return pr.status === 'overdue';
    if (filter === 'upcoming') return pr.status === 'pending' && pr.promisedDate > today;
    if (filter === 'collected') return pr.status === 'collected';
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
          Payment Promise Tracker
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[#18251f] mt-0.5">
          Collections & Reminder Drafts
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* New Promise Form */}
        <form onSubmit={handleCreatePromise} className="rounded-2xl border border-[#e4ebe6] bg-white p-5 space-y-4 h-fit">
          <h2 className="font-display text-lg font-bold text-[#18251f] flex items-center gap-2">
            <CalendarCheck2 className="h-5 w-5 text-[#176b4b]" />
            Record Payment Promise
          </h2>

          <div>
            <label className="block text-xs font-semibold text-[#526158] mb-1">Customer</label>
            <select
              value={customerId}
              onChange={(e) => {
                const cid = e.target.value;
                setCustomerId(cid);
                const c = customers.find((x) => x.id === cid);
                if (c && c.outstanding > 0) setAmount(String(c.outstanding));
              }}
              className="w-full rounded-lg border border-[#e4ebe6] bg-[#f7f9f6] px-3 py-2 text-sm outline-none focus:border-[#176b4b]"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Outstanding {formatINR(c.outstanding)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#526158] mb-1">Promised Amount (₹)</label>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-sm font-bold outline-none focus:border-[#176b4b]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#526158] mb-1">Promised Date</label>
            <input
              type="date"
              required
              value={promisedDate}
              onChange={(e) => setPromisedDate(e.target.value)}
              className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-sm outline-none focus:border-[#176b4b]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#526158] mb-1">Note</label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Promised after salary / evening visit"
              className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-xs outline-none focus:border-[#176b4b]"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#176b4b] py-2.5 text-xs font-semibold text-white hover:bg-[#115239] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Save Payment Promise
          </button>
          <p className="text-[11px] text-[#64736b]">
            Reminder drafts are generated for review and manual copying. Messages are never sent automatically.
          </p>
        </form>

        {/* Promise List */}
        <div className="lg:col-span-2 rounded-2xl border border-[#e4ebe6] bg-white p-5 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All'],
                ['due_today', 'Due Today'],
                ['overdue', 'Overdue'],
                ['upcoming', 'Upcoming'],
                ['collected', 'Collected'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  filter === key
                    ? 'bg-[#176b4b] text-white'
                    : 'bg-[#f7f9f6] text-[#526158] hover:bg-[#eef6f0]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#e4ebe6] p-8 text-center text-xs text-[#64736b]">
              No promises match this filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((pr) => (
                <div key={pr.id} className="rounded-xl border border-[#e4ebe6] bg-[#f7f9f6] p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm text-[#18251f]">{pr.customerName}</div>
                      <div className="text-xs text-[#526158] mt-0.5">
                        Promised <strong>{formatINR(pr.amount)}</strong> · Date: {formatShortDate(pr.promisedDate)}
                        {pr.customerOutstanding !== undefined && (
                          <span className="text-[#64736b]"> · Current Due {formatINR(pr.customerOutstanding)}</span>
                        )}
                      </div>
                      {pr.note && <div className="text-[11px] text-[#64736b] mt-0.5">{pr.note}</div>}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold capitalize ${statusBadgeClass(pr.status)}`}>
                        {pr.status}
                      </span>
                      {(pr.status === 'pending' || pr.status === 'overdue') && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => markCollected(pr)}
                          className="rounded-lg bg-[#176b4b] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#115239]"
                        >
                          Mark Collected
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Reminder Draft */}
                  <div className="rounded-lg border border-[#e4ebe6] bg-white p-3">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#64736b]">
                        Reminder Draft (Manual Send Only)
                      </span>
                      <button
                        type="button"
                        onClick={() => copyDraft(pr)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#176b4b] hover:underline"
                      >
                        {copiedId === pr.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        {copiedId === pr.id ? 'Copied' : 'Copy Draft'}
                      </button>
                    </div>
                    <p className="text-xs text-[#18251f]">{pr.reminderDraft}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
