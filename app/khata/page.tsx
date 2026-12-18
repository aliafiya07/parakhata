'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, IndianRupee, RotateCcw } from 'lucide-react';
import type { CustomerProfileData, CustomerSummary, PaymentMethod } from '@/lib/db/types';
import { formatDateTime, formatINR, statusBadgeClass } from '@/lib/format';

function makeKey() {
  return `pay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function KhataContent() {
  const searchParams = useSearchParams();
  const initialCustomerId = searchParams.get('customerId') || 'c-rina';

  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [profile, setProfile] = useState<CustomerProfileData | null>(null);

  const [amount, setAmount] = useState('450');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [isCorrection, setIsCorrection] = useState(false);
  const [correctsPaymentId, setCorrectsPaymentId] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => makeKey());

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function loadKhata(targetId: string) {
    try {
      const [custRes, profRes] = await Promise.all([
        fetch('/api/customers', { cache: 'no-store' }),
        fetch(`/api/customers/${encodeURIComponent(targetId)}`, { cache: 'no-store' }),
      ]);
      const custJson = await custRes.json();
      const profJson = await profRes.json();
      if (custRes.ok) setCustomers(custJson.customers || []);
      if (profRes.ok) {
        setProfile(profJson);
        if (profJson.customer?.outstanding > 0) {
          setAmount(String(profJson.customer.outstanding));
        }
      }
    } catch {
      setError('Failed to load khata ledger.');
    }
  }

  useEffect(() => {
    loadKhata(customerId);
  }, [customerId]);

  async function handlePaymentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId,
          amount: Number(amount),
          method: isCorrection ? 'adjustment' : method,
          note: note.trim() || undefined,
          idempotencyKey,
          isCorrection,
          correctsPaymentId: isCorrection && correctsPaymentId ? correctsPaymentId : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Payment failed');

      if (json.duplicate) {
        setNotice(json.message || 'Duplicate submission prevented.');
      } else {
        setNotice(
          `${isCorrection ? 'Correction' : 'Payment'} of ${formatINR(Number(amount))} saved. Remaining outstanding: ${formatINR(json.outstanding)}.`,
        );
        setNote('');
        setIsCorrection(false);
        setCorrectsPaymentId('');
        setIdempotencyKey(makeKey());
      }
      await loadKhata(customerId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record payment');
    } finally {
      setBusy(false);
    }
  }

  const outstanding = profile?.customer.outstanding ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
            Digital Credit Ledger
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#18251f] mt-0.5">
            Customer Khata
          </h1>
        </div>

        <div className="w-full sm:w-72">
          <label className="block text-xs font-semibold text-[#526158] mb-1">Select Customer</label>
          <select
            value={customerId}
            onChange={(e) => {
              setCustomerId(e.target.value);
              setIdempotencyKey(makeKey());
            }}
            className="w-full rounded-lg border border-[#e4ebe6] bg-white px-3 py-2 text-sm font-medium outline-none focus:border-[#176b4b]"
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — Due {formatINR(c.outstanding)}
              </option>
            ))}
          </select>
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

      {/* Balance Equation */}
      {profile && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
            <div className="text-xs text-[#64736b]">Confirmed Purchases</div>
            <div className="font-display text-2xl font-extrabold text-[#18251f] mt-1">
              {formatINR(profile.customer.totalPurchases)}
            </div>
          </div>
          <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
            <div className="text-xs text-[#64736b]">Recorded Payments</div>
            <div className="font-display text-2xl font-extrabold text-[#176b4b] mt-1">
              {formatINR(profile.customer.totalPayments)}
            </div>
          </div>
          <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
            <div className="text-xs text-[#64736b]">Outstanding Balance</div>
            <div
              className={`font-display text-2xl font-extrabold mt-1 ${
                outstanding > 0 ? 'text-[#a13529]' : 'text-[#176b4b]'
              }`}
            >
              {formatINR(outstanding)}
            </div>
            <div className="text-[11px] text-[#64736b] mt-1">
              <Link href={`/customers/${profile.customer.id}`} className="text-[#176b4b] font-semibold hover:underline">
                View full profile →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Record Payment + Payment History */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <form onSubmit={handlePaymentSubmit} className="lg:col-span-2 rounded-2xl border border-[#e4ebe6] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#18251f]">
              {isCorrection ? 'Payment Correction' : 'Record Payment'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setIsCorrection((v) => !v);
                setIdempotencyKey(makeKey());
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#526158] hover:text-[#176b4b]"
            >
              <RotateCcw className="h-3 w-3" />
              {isCorrection ? 'Normal Payment' : 'Correction Mode'}
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#526158] mb-1">
              {isCorrection ? 'Adjustment Amount (₹, can be negative)' : 'Amount (₹)'}
            </label>
            <div className="flex items-center gap-2 rounded-lg border border-[#e4ebe6] px-3 py-2">
              <IndianRupee className="h-4 w-4 text-[#176b4b]" />
              <input
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setIdempotencyKey(makeKey());
                }}
                className="w-full font-display text-lg font-bold outline-none"
              />
            </div>
            {!isCorrection && outstanding > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAmount(String(outstanding));
                    setIdempotencyKey(makeKey());
                  }}
                  className="rounded-full border border-[#d5e9dc] bg-[#eef6f0] px-2.5 py-1 text-[11px] font-semibold text-[#176b4b]"
                >
                  Full ({formatINR(outstanding)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAmount(String(Math.round(outstanding / 2)));
                    setIdempotencyKey(makeKey());
                  }}
                  className="rounded-full border border-[#e4ebe6] bg-[#f7f9f6] px-2.5 py-1 text-[11px] text-[#526158]"
                >
                  Half ({formatINR(Math.round(outstanding / 2))})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAmount('250');
                    setIdempotencyKey(makeKey());
                  }}
                  className="rounded-full border border-[#e4ebe6] bg-[#f7f9f6] px-2.5 py-1 text-[11px] text-[#526158]"
                >
                  ₹250
                </button>
              </div>
            )}
          </div>

          {!isCorrection ? (
            <div>
              <label className="block text-xs font-semibold text-[#526158] mb-1">Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-sm outline-none focus:border-[#176b4b]"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[#526158] mb-1">
                Reference Payment (optional)
              </label>
              <select
                value={correctsPaymentId}
                onChange={(e) => setCorrectsPaymentId(e.target.value)}
                className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-xs outline-none focus:border-[#176b4b]"
              >
                <option value="">Select payment to adjust...</option>
                {profile?.payments.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} · {formatINR(p.amount)} ({formatDateTime(p.createdAt)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#526158] mb-1">Note</label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={isCorrection ? 'Reason for adjustment...' : 'Optional receipt note...'}
              className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-xs outline-none focus:border-[#176b4b]"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#176b4b] py-2.5 text-xs font-semibold text-white hover:bg-[#115239] disabled:opacity-50"
          >
            {busy ? 'Saving...' : isCorrection ? 'Save Payment Correction' : 'Record Payment'}
          </button>
          <p className="text-[11px] text-[#64736b]">
            Duplicate submissions are automatically blocked via idempotency keys, and Geniffy memory is updated.
          </p>
        </form>

        <div className="lg:col-span-3 rounded-2xl border border-[#e4ebe6] bg-white p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#18251f]">
            Transaction & Payment Ledger
          </h2>
          {!profile ? (
            <p className="text-xs text-[#64736b]">Loading ledger...</p>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#64736b] mb-2">
                  Payment Entries ({profile.payments.length})
                </h3>
                {profile.payments.length === 0 ? (
                  <p className="text-xs text-[#64736b]">No payments recorded for this customer yet.</p>
                ) : (
                  <div className="divide-y divide-[#e4ebe6] text-xs">
                    {profile.payments.map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-[#18251f]">
                            {p.isCorrection ? 'Adjustment' : p.method.toUpperCase()} ·{' '}
                            <span className="font-mono text-[11px] text-[#64736b]">{p.id}</span>
                          </div>
                          <div className="text-[11px] text-[#64736b]">
                            {formatDateTime(p.createdAt)} · {p.note}
                          </div>
                        </div>
                        <div className={`font-bold ${p.amount < 0 ? 'text-[#a13529]' : 'text-[#176b4b]'}`}>
                          {formatINR(p.amount)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-[#e4ebe6] pt-4">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#64736b] mb-2">
                  Purchase Entries ({profile.orders.length})
                </h3>
                {profile.orders.length === 0 ? (
                  <p className="text-xs text-[#64736b]">No orders yet.</p>
                ) : (
                  <div className="divide-y divide-[#e4ebe6] text-xs">
                    {profile.orders.map((o) => (
                      <div key={o.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-[#18251f]">
                            {o.items.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(' · ')}
                          </div>
                          <div className="text-[11px] text-[#64736b]">
                            {o.id} · {formatDateTime(o.createdAt)}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[#18251f]">{formatINR(o.total)}</div>
                          <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${statusBadgeClass(o.status)}`}>
                            {o.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function KhataPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-[#64736b]">Loading khata...</div>}>
      <KhataContent />
    </Suspense>
  );
}
