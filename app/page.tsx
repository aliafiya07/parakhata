'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  IndianRupee,
  PackageCheck,
  Plus,
  RefreshCw,
  ShoppingBag,
  Truck,
  UserPlus,
  Wallet,
} from 'lucide-react';
import type { DashboardData } from '@/lib/db/types';
import { formatDateTime, formatINR, formatShortDate, statusBadgeClass } from '@/lib/format';
import { useLanguage } from '@/components/LanguageProvider';
import { SalesChart } from '@/components/SalesChart';

export default function DashboardPage() {
  const { t } = useLanguage();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/dashboard', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load dashboard');
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 rounded-lg bg-[#e4ebe6] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-[#e4ebe6] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-2xl border border-[#f2cbc6] bg-[#fdf0ee] p-6 text-sm text-[#a13529]">
        <div className="flex items-center gap-2 font-semibold">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
        <button
          onClick={loadDashboard}
          className="mt-3 rounded-lg bg-[#176b4b] px-4 py-2 text-xs font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const kpiCards = [
    {
      label: t.kpis.totalSales,
      value: formatINR(data.kpis.totalSales),
      hint: 'Confirmed & completed orders',
      icon: IndianRupee,
      accent: 'text-[#176b4b] bg-[#eef6f0]',
    },
    {
      label: t.kpis.totalOutstanding,
      value: formatINR(data.kpis.totalOutstandingCredit),
      hint: 'Confirmed purchases minus payments',
      icon: Wallet,
      accent: 'text-[#946200] bg-[#fef7e6]',
    },
    {
      label: t.kpis.todaysOrders,
      value: String(data.kpis.todaysOrders),
      hint: `For ${formatShortDate(data.referenceDate)}`,
      icon: ShoppingBag,
      accent: 'text-[#176b4b] bg-[#eef6f0]',
    },
    {
      label: t.kpis.pendingDeliveries,
      value: String(data.kpis.pendingDeliveries),
      hint: 'Scheduled or out for delivery',
      icon: Truck,
      accent: 'text-[#18251f] bg-[#f1f5f3]',
    },
    {
      label: t.kpis.paymentsCollected,
      value: formatINR(data.kpis.paymentsCollected),
      hint: 'Total recorded settlements',
      icon: PackageCheck,
      accent: 'text-[#115239] bg-[#e6f4ea]',
    },
    {
      label: t.kpis.pendingCollections,
      value: formatINR(data.kpis.pendingCollections),
      hint: 'Open & overdue promises',
      icon: CalendarClock,
      accent: 'text-[#a13529] bg-[#fdf0ee]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
            {data.shop.name} · {data.shop.location}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18251f] mt-1">
            {t.nav.dashboard}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#176b4b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#115239] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            {t.common.newOrderDraft}
          </Link>
          <Link
            href="/khata"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#18251f] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2a3b33] transition-colors"
          >
            <IndianRupee className="h-3.5 w-3.5" />
            {t.common.recordPayment}
          </Link>
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4ebe6] bg-white px-3.5 py-2 text-xs font-semibold text-[#18251f] hover:bg-[#eef6f0] transition-colors"
          >
            <UserPlus className="h-3.5 w-3.5 text-[#176b4b]" />
            {t.common.addCustomer}
          </Link>
          <Link
            href="/collections"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4ebe6] bg-white px-3.5 py-2 text-xs font-semibold text-[#18251f] hover:bg-[#eef6f0] transition-colors"
          >
            <CalendarClock className="h-3.5 w-3.5 text-[#176b4b]" />
            {t.common.addPromise}
          </Link>
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            aria-label="Refresh dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4ebe6] bg-white px-3 py-2 text-xs font-semibold text-[#526158] hover:bg-[#f7f9f6] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-[#e4ebe6] bg-white p-5 flex items-start justify-between gap-3"
            >
              <div>
                <div className="text-xs font-medium text-[#64736b]">{card.label}</div>
                <div className="font-display text-2xl font-extrabold text-[#18251f] mt-2">
                  {card.value}
                </div>
                <div className="text-[11px] text-[#64736b] mt-1">{card.hint}</div>
              </div>
              <div className={`rounded-xl p-2.5 ${card.accent}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Chart + Customer Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl border border-[#e4ebe6] bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
                7-Day Cashflow
              </div>
              <h2 className="font-display text-lg font-bold text-[#18251f]">
                Sales vs. Payments Collected
              </h2>
            </div>
            <Link
              href="/deliveries"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#176b4b] hover:underline"
            >
              Daily Briefing <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <SalesChart data={data.chartSeries} />
        </div>

        <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
                Live Feed
              </div>
              <h2 className="font-display text-lg font-bold text-[#18251f]">
                Customer Activity
              </h2>
            </div>
            <Link href="/customers" className="text-xs font-semibold text-[#176b4b] hover:underline">
              All Customers
            </Link>
          </div>

          <div className="space-y-3 flex-1 overflow-auto">
            {data.customerActivity.length === 0 ? (
              <p className="text-xs text-[#64736b]">No customer activity yet.</p>
            ) : (
              data.customerActivity.map((act, idx) => (
                <Link
                  key={`${act.customerId}-${idx}`}
                  href={`/customers/${act.customerId}`}
                  className="block rounded-xl border border-[#e4ebe6] bg-[#f7f9f6] p-3 hover:border-[#d5e9dc] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#18251f]">{act.customerName}</span>
                    <span className="text-xs font-bold text-[#176b4b]">{formatINR(act.amount)}</span>
                  </div>
                  <p className="text-[11px] text-[#526158] mt-1 line-clamp-1">{act.summary}</p>
                  <div className="text-[10px] text-[#64736b] mt-1">{formatDateTime(act.timestamp)}</div>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Today's Deliveries & Today's Collection Schedule */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
                Schedule
              </div>
              <h2 className="font-display text-lg font-bold text-[#18251f]">
                Today’s Delivery Schedule
              </h2>
            </div>
            <Link href="/deliveries" className="text-xs font-semibold text-[#176b4b] hover:underline">
              Manage
            </Link>
          </div>

          {data.todaysDeliveries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#e4ebe6] p-6 text-center text-xs text-[#64736b]">
              No pending deliveries for today.
            </div>
          ) : (
            <div className="divide-y divide-[#e4ebe6]">
              {data.todaysDeliveries.map((ord) => (
                <div key={ord.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/customers/${ord.customerId}`}
                      className="text-sm font-semibold text-[#18251f] hover:text-[#176b4b]"
                    >
                      {ord.customerName}
                    </Link>
                    <p className="text-xs text-[#526158] mt-0.5">
                      {ord.items.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(' · ')}
                    </p>
                    <p className="text-[11px] text-[#64736b] mt-0.5 truncate">{ord.deliveryAddress}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-[#18251f]">{formatINR(ord.total)}</div>
                    <span
                      className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${statusBadgeClass(
                        ord.deliveryStatus,
                      )}`}
                    >
                      {ord.deliveryStatus.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
                Promises
              </div>
              <h2 className="font-display text-lg font-bold text-[#18251f]">
                Collection Schedule
              </h2>
            </div>
            <Link href="/collections" className="text-xs font-semibold text-[#176b4b] hover:underline">
              Open Tracker
            </Link>
          </div>

          {data.todaysCollections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#e4ebe6] p-6 text-center text-xs text-[#64736b]">
              No pending payment promises.
            </div>
          ) : (
            <div className="divide-y divide-[#e4ebe6]">
              {data.todaysCollections.map((pr) => (
                <div key={pr.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/customers/${pr.customerId}`}
                      className="text-sm font-semibold text-[#18251f] hover:text-[#176b4b]"
                    >
                      {pr.customerName}
                    </Link>
                    <p className="text-xs text-[#526158] mt-0.5">
                      Promised for {formatShortDate(pr.promisedDate)}
                    </p>
                    {pr.note && <p className="text-[11px] text-[#64736b] mt-0.5">{pr.note}</p>}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-[#18251f]">{formatINR(pr.amount)}</div>
                    <span
                      className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${statusBadgeClass(
                        pr.status,
                      )}`}
                    >
                      {pr.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="rounded-2xl border border-[#e4ebe6] bg-white p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
              Audit Log
            </div>
            <h2 className="font-display text-lg font-bold text-[#18251f]">
              Recent Transactions
            </h2>
          </div>
          <Link href="/khata" className="text-xs font-semibold text-[#176b4b] hover:underline">
            View Full Khata
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e4ebe6] text-[11px] font-bold uppercase tracking-wider text-[#64736b]">
                <th className="py-2.5 pr-4">Customer</th>
                <th className="py-2.5 pr-4">Type</th>
                <th className="py-2.5 pr-4">Details</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4ebe6] text-xs">
              {data.recentTransactions.map((tx) => (
                <tr key={`${tx.kind}-${tx.id}`} className="hover:bg-[#f7f9f6]">
                  <td className="py-3 pr-4 font-semibold text-[#18251f]">
                    <Link href={`/customers/${tx.customerId}`} className="hover:text-[#176b4b]">
                      {tx.customerName}
                    </Link>
                  </td>
                  <td className="py-3 pr-4 capitalize text-[#526158]">{tx.kind}</td>
                  <td className="py-3 pr-4 text-[#526158] max-w-xs truncate">{tx.description}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${statusBadgeClass(
                        tx.status,
                      )}`}
                    >
                      {tx.status}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-[#64736b] whitespace-nowrap">
                    {formatDateTime(tx.createdAt)}
                  </td>
                  <td className="py-3 text-right font-bold text-[#18251f] whitespace-nowrap">
                    {tx.kind === 'payment' ? `+${formatINR(tx.amount)}` : formatINR(tx.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
