'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, CheckCircle2, RefreshCw, Truck, Wallet } from 'lucide-react';
import type { DailyBriefingData, DeliveryStatus } from '@/lib/db/types';
import { formatINR, formatShortDate, statusBadgeClass } from '@/lib/format';

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function DeliveriesBriefingPage() {
  const [date, setDate] = useState(() => todayIso());
  const [briefing, setBriefing] = useState<DailyBriefingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  async function loadBriefing(targetDate: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/briefing?date=${targetDate}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok) setBriefing(json);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBriefing(date);
  }, [date]);

  async function updateDelivery(orderId: string, deliveryStatus: DeliveryStatus) {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deliveryStatus,
        status: deliveryStatus === 'delivered' ? 'completed' : undefined,
      }),
    });
    if (res.ok) {
      setNotice(`Delivery ${orderId} updated to ${deliveryStatus.replace(/_/g, ' ')}.`);
      await loadBriefing(date);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
            Daily Business Briefing
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#18251f] mt-0.5">
            Deliveries & Collections Briefing
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-[#e4ebe6] bg-white px-3 py-1.5">
            <Calendar className="h-4 w-4 text-[#176b4b]" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Briefing date"
              className="text-xs font-semibold text-[#18251f] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => loadBriefing(date)}
            className="rounded-lg border border-[#e4ebe6] bg-white p-2 text-[#526158] hover:bg-[#f7f9f6]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-[#d5e9dc] bg-[#eef6f0] px-4 py-3 text-xs font-medium text-[#176b4b] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}

      {briefing && (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#e4ebe6] bg-white p-4">
              <div className="text-xs text-[#64736b]">Orders Received</div>
              <div className="font-display text-2xl font-extrabold text-[#18251f] mt-1">
                {briefing.summary.ordersReceived}
              </div>
            </div>
            <div className="rounded-2xl border border-[#e4ebe6] bg-white p-4">
              <div className="text-xs text-[#64736b]">Orders Completed</div>
              <div className="font-display text-2xl font-extrabold text-[#176b4b] mt-1">
                {briefing.summary.ordersCompleted}
              </div>
            </div>
            <div className="rounded-2xl border border-[#e4ebe6] bg-white p-4">
              <div className="text-xs text-[#64736b]">Payments Collected</div>
              <div className="font-display text-2xl font-extrabold text-[#176b4b] mt-1">
                {formatINR(briefing.summary.paymentsCollectedAmount)}
              </div>
            </div>
            <div className="rounded-2xl border border-[#e4ebe6] bg-white p-4">
              <div className="text-xs text-[#64736b]">Pending Collections</div>
              <div className="font-display text-2xl font-extrabold text-[#a13529] mt-1">
                {formatINR(briefing.summary.pendingCollectionsAmount)}
              </div>
            </div>
          </div>

          {/* Deliveries Section */}
          <section className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-[#18251f] flex items-center gap-2">
                <Truck className="h-5 w-5 text-[#176b4b]" />
                DELIVERIES ({briefing.deliveries.length})
              </h2>
              <span className="text-xs text-[#64736b]">
                {briefing.summary.pendingDeliveriesCount} remaining
              </span>
            </div>

            {briefing.deliveries.length === 0 ? (
              <p className="text-xs text-[#64736b]">No deliveries scheduled for this date.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#e4ebe6] text-[11px] font-bold uppercase tracking-wider text-[#64736b]">
                      <th className="py-2.5 pr-4">Customer</th>
                      <th className="py-2.5 pr-4">Order Details</th>
                      <th className="py-2.5 pr-4">Delivery Address</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Update</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e4ebe6]">
                    {briefing.deliveries.map((d) => (
                      <tr key={d.id}>
                        <td className="py-3 pr-4 font-bold text-[#18251f]">
                          <Link href={`/customers/${d.customerId}`} className="hover:text-[#176b4b]">
                            {d.customerName}
                          </Link>
                        </td>
                        <td className="py-3 pr-4 text-[#18251f]">
                          {d.items.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(' · ')} ({formatINR(d.total)})
                        </td>
                        <td className="py-3 pr-4 text-[#526158]">{d.deliveryAddress}</td>
                        <td className="py-3 pr-4">
                          <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold capitalize ${statusBadgeClass(d.deliveryStatus)}`}>
                            {d.deliveryStatus.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap space-x-1">
                          {d.deliveryStatus !== 'out_for_delivery' && d.deliveryStatus !== 'delivered' && (
                            <button
                              type="button"
                              onClick={() => updateDelivery(d.id, 'out_for_delivery')}
                              className="rounded-md border border-[#d5e9dc] bg-[#eef6f0] px-2.5 py-1 text-[11px] font-semibold text-[#176b4b]"
                            >
                              Dispatch
                            </button>
                          )}
                          {d.deliveryStatus !== 'delivered' && (
                            <button
                              type="button"
                              onClick={() => updateDelivery(d.id, 'delivered')}
                              className="rounded-md bg-[#176b4b] px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Delivered
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Collections Section */}
          <section className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-[#18251f] flex items-center gap-2">
                <Wallet className="h-5 w-5 text-[#176b4b]" />
                COLLECTIONS ({briefing.collections.length})
              </h2>
              <Link href="/collections" className="text-xs font-semibold text-[#176b4b] hover:underline">
                Manage Promises →
              </Link>
            </div>

            {briefing.collections.length === 0 ? (
              <p className="text-xs text-[#64736b]">No collections scheduled.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#e4ebe6] text-[11px] font-bold uppercase tracking-wider text-[#64736b]">
                      <th className="py-2.5 pr-4">Customer</th>
                      <th className="py-2.5 pr-4 text-right">Promised / Outstanding</th>
                      <th className="py-2.5 pr-4">Promised Date</th>
                      <th className="py-2.5">Collection Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e4ebe6]">
                    {briefing.collections.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 pr-4 font-bold text-[#18251f]">
                          <Link href={`/customers/${c.customerId}`} className="hover:text-[#176b4b]">
                            {c.customerName}
                          </Link>
                        </td>
                        <td className="py-3 pr-4 text-right font-bold text-[#18251f]">
                          {formatINR(c.amount)}
                          {c.customerOutstanding !== undefined && (
                            <span className="block text-[10px] font-normal text-[#64736b]">
                              Total due: {formatINR(c.customerOutstanding)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-[#526158]">{formatShortDate(c.promisedDate)}</td>
                        <td className="py-3">
                          <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold capitalize ${statusBadgeClass(c.status)}`}>
                            {c.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
