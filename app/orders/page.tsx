'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  Languages,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { CustomerSummary, Order, OrderItem, OrderStatus, Product, SupportedLanguage } from '@/lib/db/types';
import { formatDateTime, formatINR, statusBadgeClass } from '@/lib/format';

interface DraftResponse {
  draft: {
    originalMessage: string;
    detectedLanguage: SupportedLanguage;
    referencesPreviousOrder: boolean;
    usedMemorySource: 'geniffy' | 'ledger_fallback' | 'none';
    items: OrderItem[];
    removedItems: string[];
    total: number;
    warnings: string[];
    translationNote: string;
  };
  previousBalance: number;
  recall: {
    configured: boolean;
    available: boolean;
    shopSpace: string;
    briefing: string;
    memories: Array<{ id: number; text: string; category: string }>;
    error?: string;
  };
}

const SAMPLE_PHRASES = [
  { label: 'Same + 2 kg atta', text: 'Same as last week, plus 2 kg atta.' },
  { label: 'Same as last week', text: 'Same as last week.' },
  { label: '5 kg rice + 1 L oil', text: 'Give me 5 kg rice and 1 litre mustard oil.' },
  { label: 'Remove sugar', text: 'Same as last time, remove the sugar from my previous order.' },
  { label: 'বাংলা: গত সপ্তাহের মতোই ২ কেজি আটা', text: 'গত সপ্তাহের মতোই ২ কেজি আটা দাও।' },
  { label: 'हिन्दी: ५ किलो चावल और १ लीटर सरसों तेल', text: '५ किलो चावल और १ लीटर सरसों का तेल दो।' },
];

function OrdersContent() {
  const searchParams = useSearchParams();
  const initialCustomerId = searchParams.get('customerId') || 'c-rina';

  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [message, setMessage] = useState('Same as last week, plus 2 kg atta.');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [search, setSearch] = useState('');

  const [draftState, setDraftState] = useState<DraftResponse | null>(null);
  const [editableItems, setEditableItems] = useState<OrderItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function loadAll() {
    try {
      const [custRes, ordRes] = await Promise.all([
        fetch('/api/customers', { cache: 'no-store' }),
        fetch('/api/orders', { cache: 'no-store' }),
      ]);
      const custJson = await custRes.json();
      const ordJson = await ordRes.json();
      if (custRes.ok) setCustomers(custJson.customers || []);
      if (ordRes.ok) {
        setOrders(ordJson.orders || []);
        setProducts(ordJson.products || []);
      }
    } catch {
      setError('Failed to load orders data.');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleGenerateDraft(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/orders/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId, message }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not generate draft');
      setDraftState(json);
      setEditableItems(json.draft.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Draft generation failed');
    } finally {
      setBusy(false);
    }
  }

  function updateItem(idx: number, field: keyof OrderItem, rawValue: string) {
    setEditableItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (field === 'qty' || field === 'unitPrice') {
          const num = Math.max(0, Number(rawValue) || 0);
          const next = { ...item, [field]: num };
          next.lineTotal = Math.round(next.qty * next.unitPrice * 100) / 100;
          return next;
        }
        return { ...item, [field]: rawValue };
      }),
    );
  }

  function addBlankRow() {
    const fallback = products[0];
    setEditableItems((prev) => [
      ...prev,
      {
        name: fallback?.name || 'atta',
        qty: 1,
        unit: fallback?.unit || 'kg',
        unitPrice: fallback?.unitPrice || 50,
        lineTotal: fallback?.unitPrice || 50,
      },
    ]);
  }

  function removeRow(idx: number) {
    setEditableItems((prev) => prev.filter((_, i) => i !== idx));
  }

  const draftTotal = Math.round(editableItems.reduce((s, i) => s + i.lineTotal, 0) * 100) / 100;

  async function handleConfirmOrder() {
    if (!draftState || editableItems.length === 0) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/orders/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId,
          originalMessage: draftState.draft.originalMessage,
          language: draftState.draft.detectedLanguage,
          items: editableItems,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not confirm order');
      setNotice(
        `Order ${json.order.id} confirmed for ${formatINR(json.order.total)}. Outstanding balance is now ${formatINR(json.outstanding)}.`,
      );
      setDraftState(null);
      setEditableItems([]);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order confirmation failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleSavePending() {
    if (!message.trim()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/orders/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId, message, saveAsPending: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save pending order');
      setNotice(`Saved pending draft ${json.pendingOrder?.id || ''} (not added to confirmed khata or Geniffy yet).`);
      setDraftState(null);
      setEditableItems([]);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save pending draft');
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusChange(orderId: string, status: OrderStatus) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update status');
      setNotice(`Order ${orderId} marked as ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  }

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (o.customerName || '').toLowerCase().includes(q) ||
      o.originalMessage.toLowerCase().includes(q) ||
      o.items.some((i) => i.name.toLowerCase().includes(q)) ||
      o.id.toLowerCase().includes(q)
    );
  });

  const selectedCustomer = customers.find((c) => c.id === customerId);

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
          Smart Order Management
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[#18251f] mt-0.5">
          Orders & Draft Review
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

      {/* Composer + Draft Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleGenerateDraft} className="rounded-2xl border border-[#e4ebe6] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
                Step 1 · Message to Draft
              </div>
              <h2 className="font-display text-lg font-bold text-[#18251f]">
                Customer Order Message
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#eef6f0] border border-[#d5e9dc] px-2.5 py-1 text-[10px] font-semibold text-[#176b4b]">
              <Languages className="h-3 w-3" /> EN / বাংলা / हिन्दी
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#526158] mb-1">Customer</label>
            <select
              value={customerId}
              onChange={(e) => {
                setCustomerId(e.target.value);
                setDraftState(null);
              }}
              className="w-full rounded-lg border border-[#e4ebe6] bg-[#f7f9f6] px-3 py-2 text-sm font-medium outline-none focus:border-[#176b4b]"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Due {formatINR(c.outstanding)})
                </option>
              ))}
            </select>
            {selectedCustomer && (
              <p className="text-[11px] text-[#64736b] mt-1">
                Previous outstanding balance: <strong className="text-[#18251f]">{formatINR(selectedCustomer.outstanding)}</strong> · Last order: {selectedCustomer.lastOrderDate ? formatDateTime(selectedCustomer.lastOrderDate) : 'None'}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#526158] mb-1">
              Message (English, Bengali, or Hindi)
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder='e.g. "Same as last week, plus 2 kg atta" or "গত সপ্তাহের মতোই ২ কেজি আটা দাও।"'
              className="w-full rounded-lg border border-[#e4ebe6] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#176b4b]"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_PHRASES.map((sp) => (
              <button
                key={sp.label}
                type="button"
                onClick={() => setMessage(sp.text)}
                className="rounded-full border border-[#e4ebe6] bg-[#f7f9f6] px-2.5 py-1 text-[11px] text-[#526158] hover:border-[#176b4b] hover:text-[#176b4b]"
              >
                {sp.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#176b4b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#115239] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {busy ? 'Recalling & Drafting...' : 'Generate Order Draft'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSavePending}
              className="rounded-lg border border-[#e4ebe6] bg-white px-4 py-2.5 text-xs font-semibold text-[#526158] hover:bg-[#f7f9f6] disabled:opacity-50"
            >
              Save as Pending
            </button>
          </div>
        </form>

        {/* Draft Confirmation Panel */}
        <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5 flex flex-col justify-between">
          {!draftState ? (
            <div className="flex flex-col items-center justify-center text-center h-full py-10">
              <Brain className="h-8 w-8 text-[#176b4b] opacity-60 mb-2" />
              <h3 className="font-display text-base font-bold text-[#18251f]">
                Draft Confirmation Required
              </h3>
              <p className="text-xs text-[#64736b] max-w-sm mt-1">
                Click <strong>Generate Order Draft</strong> to recall the customer’s previous order from Geniffy,
                parse changes, and inspect item totals before confirming.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
                    Step 2 · Review & Confirm
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#18251f]">
                    Structured Order Draft
                  </h2>
                </div>
                <span className="rounded-full border border-[#d5e9dc] bg-[#eef6f0] px-2.5 py-1 text-[10px] font-semibold text-[#176b4b]">
                  Source: {draftState.draft.usedMemorySource}
                </span>
              </div>

              <div className="rounded-xl border border-[#e4ebe6] bg-[#f7f9f6] p-3 text-xs space-y-1">
                <div className="font-semibold text-[#18251f]">
                  Original ({draftState.draft.detectedLanguage.toUpperCase()}): “{draftState.draft.originalMessage}”
                </div>
                <div className="text-[#526158]">{draftState.draft.translationNote}</div>
                {draftState.recall.briefing && (
                  <div className="mt-1.5 pt-1.5 border-t border-[#e4ebe6] text-[11px] text-[#526158] max-h-20 overflow-auto">
                    <strong>Geniffy Recall:</strong> {draftState.recall.briefing}
                  </div>
                )}
              </div>

              {draftState.draft.warnings.length > 0 && (
                <div className="rounded-xl border border-[#f5dfa6] bg-[#fef7e6] p-3 text-[11px] text-[#946200] space-y-1">
                  {draftState.draft.warnings.map((w, idx) => (
                    <div key={idx}>• {w}</div>
                  ))}
                </div>
              )}

              {/* Editable Line Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#526158]">
                  <span>Draft Items (editable)</span>
                  <button
                    type="button"
                    onClick={addBlankRow}
                    className="inline-flex items-center gap-1 text-[#176b4b] hover:underline"
                  >
                    <Plus className="h-3 w-3" /> Add Item
                  </button>
                </div>

                {editableItems.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                    <input
                      value={item.name}
                      onChange={(e) => updateItem(idx, 'name', e.target.value)}
                      aria-label="Item name"
                      className="col-span-4 rounded-lg border border-[#e4ebe6] px-2.5 py-1.5"
                    />
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      value={item.qty}
                      onChange={(e) => updateItem(idx, 'qty', e.target.value)}
                      aria-label="Quantity"
                      className="col-span-2 rounded-lg border border-[#e4ebe6] px-2 py-1.5 text-right"
                    />
                    <input
                      value={item.unit}
                      onChange={(e) => updateItem(idx, 'unit', e.target.value)}
                      aria-label="Unit"
                      className="col-span-2 rounded-lg border border-[#e4ebe6] px-2 py-1.5"
                    />
                    <input
                      type="number"
                      min="0"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                      aria-label="Unit price"
                      className="col-span-2 rounded-lg border border-[#e4ebe6] px-2 py-1.5 text-right"
                    />
                    <div className="col-span-1 text-right font-bold text-[#18251f]">
                      ₹{item.lineTotal}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      aria-label="Remove item"
                      className="col-span-1 text-[#a13529] hover:opacity-75 flex justify-end"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="border-t border-[#e4ebe6] pt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-xs space-y-0.5">
                  <div>
                    Draft Total: <strong className="text-base text-[#18251f]">{formatINR(draftTotal)}</strong>
                  </div>
                  <div className="text-[#64736b]">
                    Previous due {formatINR(draftState.previousBalance)} → Projected due{' '}
                    <strong>{formatINR(draftState.previousBalance + draftTotal)}</strong>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftState(null);
                      setEditableItems([]);
                    }}
                    className="rounded-lg border border-[#e4ebe6] px-3 py-2 text-xs font-semibold text-[#526158]"
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    disabled={busy || editableItems.length === 0}
                    onClick={handleConfirmOrder}
                    className="rounded-lg bg-[#176b4b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115239] disabled:opacity-50"
                  >
                    Confirm & Save Order
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Orders List with Status Tabs */}
      <div className="rounded-2xl border border-[#e4ebe6] bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'pending', 'confirmed', 'completed', 'cancelled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  statusFilter === st
                    ? 'bg-[#176b4b] text-white'
                    : 'bg-[#f7f9f6] text-[#526158] hover:bg-[#eef6f0]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-[#64736b] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search orders..."
              className="w-full rounded-lg border border-[#e4ebe6] bg-[#f7f9f6] pl-8 pr-3 py-1.5 text-xs outline-none focus:border-[#176b4b]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#e4ebe6] text-[11px] font-bold uppercase tracking-wider text-[#64736b]">
                <th className="py-2.5 pr-4">Order</th>
                <th className="py-2.5 pr-4">Customer</th>
                <th className="py-2.5 pr-4">Items & Original Message</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4 text-right">Total</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4ebe6]">
              {filteredOrders.map((o) => (
                <tr key={o.id} className="hover:bg-[#f7f9f6]">
                  <td className="py-3 pr-4">
                    <div className="font-mono font-semibold text-[#18251f]">{o.id}</div>
                    <div className="text-[11px] text-[#64736b]">{formatDateTime(o.createdAt)}</div>
                  </td>
                  <td className="py-3 pr-4 font-semibold text-[#18251f]">{o.customerName}</td>
                  <td className="py-3 pr-4">
                    <div className="font-medium text-[#18251f]">
                      {o.items.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(' · ')}
                    </div>
                    <div className="text-[11px] text-[#64736b] mt-0.5">
                      [{o.language.toUpperCase()}] “{o.originalMessage}”
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${statusBadgeClass(o.status)}`}>
                      {o.status}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-right font-bold text-[#18251f]">{formatINR(o.total)}</td>
                  <td className="py-3 text-right whitespace-nowrap space-x-1">
                    {o.status === 'pending' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStatusChange(o.id, 'confirmed')}
                        className="rounded-md bg-[#176b4b] px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Confirm
                      </button>
                    )}
                    {o.status === 'confirmed' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStatusChange(o.id, 'completed')}
                        className="rounded-md border border-[#d5e9dc] bg-[#eef6f0] px-2.5 py-1 text-[11px] font-semibold text-[#176b4b]"
                      >
                        Complete
                      </button>
                    )}
                    {(o.status === 'pending' || o.status === 'confirmed') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStatusChange(o.id, 'cancelled')}
                        className="rounded-md border border-[#f2cbc6] px-2.5 py-1 text-[11px] font-semibold text-[#a13529]"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-[#64736b]">Loading orders...</div>}>
      <OrdersContent />
    </Suspense>
  );
}
