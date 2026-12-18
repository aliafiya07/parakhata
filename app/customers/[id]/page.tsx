'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Brain,
  CalendarClock,
  IndianRupee,
  MapPin,
  Phone,
  ShoppingBag,
} from 'lucide-react';
import type { CustomerProfileData } from '@/lib/db/types';
import { formatDateTime, formatINR, formatShortDate, statusBadgeClass } from '@/lib/format';

export default function CustomerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [profile, setProfile] = useState<CustomerProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/api/customers/${encodeURIComponent(id)}`, { cache: 'no-store' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Customer not found');
        setProfile(json);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to load customer profile');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (loading) {
    return <div className="p-8 text-xs text-[#64736b]">Loading customer profile...</div>;
  }

  if (error || !profile) {
    return (
      <div className="rounded-2xl border border-[#f2cbc6] bg-[#fdf0ee] p-6 text-sm text-[#a13529]">
        <p className="font-semibold">{error || 'Customer not found'}</p>
        <Link href="/customers" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#176b4b]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Customers
        </Link>
      </div>
    );
  }

  const { customer, orders, payments, promises, frequentItems } = profile;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#176b4b] hover:underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All Customers
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold text-[#18251f]">{customer.name}</h1>
            <span className="rounded-full border border-[#d5e9dc] bg-[#eef6f0] px-2.5 py-0.5 text-[11px] font-mono text-[#176b4b]">
              {customer.id}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#526158] mt-1.5">
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3.5 w-3.5 text-[#64736b]" /> {customer.phone}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[#64736b]" /> {customer.address}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`/orders?customerId=${customer.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#176b4b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#115239]"
          >
            <ShoppingBag className="h-3.5 w-3.5" /> New Order Draft
          </Link>
          <Link
            href={`/khata?customerId=${customer.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#18251f] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <IndianRupee className="h-3.5 w-3.5" /> Record Payment
          </Link>
          <Link
            href={`/memory?customerId=${customer.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4ebe6] bg-white px-3.5 py-2 text-xs font-semibold text-[#18251f] hover:bg-[#eef6f0]"
          >
            <Brain className="h-3.5 w-3.5 text-[#176b4b]" /> View Memory
          </Link>
        </div>
      </div>

      {/* Balance Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
          <div className="text-xs text-[#64736b]">Outstanding Balance</div>
          <div className={`font-display text-2xl font-extrabold mt-1.5 ${customer.outstanding > 0 ? 'text-[#a13529]' : 'text-[#176b4b]'}`}>
            {formatINR(customer.outstanding)}
          </div>
          <div className="text-[11px] text-[#64736b] mt-1">Confirmed purchases − recorded payments</div>
        </div>
        <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
          <div className="text-xs text-[#64736b]">Total Confirmed Purchases</div>
          <div className="font-display text-2xl font-extrabold text-[#18251f] mt-1.5">
            {formatINR(customer.totalPurchases)}
          </div>
          <div className="text-[11px] text-[#64736b] mt-1">{customer.orderCount} orders on record</div>
        </div>
        <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
          <div className="text-xs text-[#64736b]">Total Payments Received</div>
          <div className="font-display text-2xl font-extrabold text-[#176b4b] mt-1.5">
            {formatINR(customer.totalPayments)}
          </div>
          <div className="text-[11px] text-[#64736b] mt-1">{payments.length} payment entries</div>
        </div>
      </div>

      {/* Frequently Ordered Products & Payment Promises */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
          <h2 className="font-display text-base font-bold text-[#18251f] mb-3">
            Frequently Ordered Products
          </h2>
          {frequentItems.length === 0 ? (
            <p className="text-xs text-[#64736b]">No confirmed orders yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {frequentItems.map((fi) => (
                <div
                  key={`${fi.name}-${fi.unit}`}
                  className="rounded-xl border border-[#d5e9dc] bg-[#eef6f0] px-3 py-2 text-xs"
                >
                  <span className="font-bold text-[#18251f] capitalize">{fi.name}</span>
                  <span className="text-[#526158] ml-1.5">
                    · {fi.totalQty} {fi.unit} ({fi.orderCount}×)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-bold text-[#18251f]">Payment Promises</h2>
            <Link href="/collections" className="text-xs font-semibold text-[#176b4b] hover:underline">
              Manage
            </Link>
          </div>
          {promises.length === 0 ? (
            <p className="text-xs text-[#64736b]">No payment promises recorded.</p>
          ) : (
            <div className="space-y-2.5">
              {promises.map((pr) => (
                <div key={pr.id} className="rounded-xl border border-[#e4ebe6] bg-[#f7f9f6] p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#18251f]">
                      <CalendarClock className="h-3.5 w-3.5 text-[#176b4b]" />
                      Promised {formatINR(pr.amount)} on {formatShortDate(pr.promisedDate)}
                    </div>
                    {pr.note && <p className="text-[11px] text-[#64736b] mt-0.5">{pr.note}</p>}
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${statusBadgeClass(pr.status)}`}>
                    {pr.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Previous Orders & Payment History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
          <h2 className="font-display text-base font-bold text-[#18251f] mb-3">Previous Orders</h2>
          {orders.length === 0 ? (
            <p className="text-xs text-[#64736b]">No orders yet.</p>
          ) : (
            <div className="divide-y divide-[#e4ebe6]">
              {orders.map((o) => (
                <div key={o.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-[#18251f]">
                      {o.items.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(' · ')}
                    </div>
                    <div className="text-[11px] text-[#64736b] mt-0.5">
                      {o.id} · {formatDateTime(o.createdAt)} · “{o.originalMessage}”
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-[#18251f]">{formatINR(o.total)}</div>
                    <span className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${statusBadgeClass(o.status)}`}>
                      {o.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
          <h2 className="font-display text-base font-bold text-[#18251f] mb-3">Payment History</h2>
          {payments.length === 0 ? (
            <p className="text-xs text-[#64736b]">No payments recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#e4ebe6]">
              {payments.map((p) => (
                <div key={p.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-[#18251f]">
                      {p.isCorrection ? 'Payment Adjustment' : `Payment (${p.method.toUpperCase()})`}
                    </div>
                    <div className="text-[11px] text-[#64736b] mt-0.5">
                      {formatDateTime(p.createdAt)} · {p.note}
                    </div>
                  </div>
                  <div className="font-bold text-[#176b4b]">{formatINR(p.amount)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
