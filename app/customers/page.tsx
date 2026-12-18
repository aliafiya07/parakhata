'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Edit3,
  ExternalLink,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { CustomerSummary, SupportedLanguage } from '@/lib/db/types';
import { formatDateTime, formatINR } from '@/lib/format';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [query, setQuery] = useState('');
  const [filterDueOnly, setFilterDueOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerSummary | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>('en');
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [confirmDelete, setConfirmDelete] = useState<CustomerSummary | null>(null);

  async function loadCustomers() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/customers', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load customers');
      setCustomers(json.customers || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load customers');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCustomers();
  }, []);

  function openCreate() {
    setEditing(null);
    setName('');
    setPhone('TEST-90000000');
    setAddress('');
    setPreferredLanguage('en');
    setModalOpen(true);
  }

  function openEdit(c: CustomerSummary) {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setAddress(c.address);
    setPreferredLanguage(c.preferredLanguage);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const url = editing ? `/api/customers/${editing.id}` : '/api/customers';
      const method = editing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, address, preferredLanguage }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save customer');
      setModalOpen(false);
      setNotice(editing ? `Updated ${json.customer.name}.` : `Added customer ${json.customer.name} (${json.customer.id}).`);
      await loadCustomers();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(c: CustomerSummary) {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/customers/${c.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete customer');
      setConfirmDelete(null);
      setNotice(`Deleted ${c.name} and cleared their Geniffy memory.`);
      await loadCustomers();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed');
    } finally {
      setSaving(false);
    }
  }

  const filtered = customers.filter((c) => {
    if (filterDueOnly && c.outstanding <= 0) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.address.toLowerCase().includes(q) ||
      c.id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[1.4px] text-[#64736b]">
            Customer Directory
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#18251f] mt-0.5">
            Customers
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#176b4b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#115239]"
        >
          <UserPlus className="h-4 w-4" />
          Add Customer
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-[#d5e9dc] bg-[#eef6f0] px-4 py-3 text-xs font-medium text-[#176b4b]">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#f2cbc6] bg-[#fdf0ee] px-4 py-3 text-xs font-medium text-[#a13529] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between rounded-2xl border border-[#e4ebe6] bg-white p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-[#64736b] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, ID, phone, or address..."
            className="w-full rounded-lg border border-[#e4ebe6] bg-[#f7f9f6] pl-9 pr-3 py-2 text-xs text-[#18251f] outline-none focus:border-[#176b4b]"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#526158] cursor-pointer">
          <input
            type="checkbox"
            checked={filterDueOnly}
            onChange={(e) => setFilterDueOnly(e.target.checked)}
            className="accent-[#176b4b] h-4 w-4"
          />
          Show customers with outstanding dues only
        </label>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[#e4ebe6] bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64736b]">Loading customers...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="h-8 w-8 text-[#64736b] mx-auto mb-2 opacity-60" />
            <p className="text-sm font-semibold text-[#18251f]">No customers found</p>
            <p className="text-xs text-[#64736b] mt-1">Try adjusting your search or add a new customer.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e4ebe6] bg-[#f7f9f6] text-[11px] font-bold uppercase tracking-wider text-[#64736b]">
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Phone & Address</th>
                  <th className="py-3 px-4 text-right">Total Purchases</th>
                  <th className="py-3 px-4 text-right">Outstanding</th>
                  <th className="py-3 px-4">Last Order</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4ebe6] text-xs">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#f7f9f6]">
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/customers/${c.id}`}
                        className="font-bold text-sm text-[#18251f] hover:text-[#176b4b] inline-flex items-center gap-1"
                      >
                        {c.name}
                        <ExternalLink className="h-3 w-3 text-[#64736b]" />
                      </Link>
                      <div className="text-[11px] text-[#64736b] font-mono mt-0.5">{c.id}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#18251f]">{c.phone}</div>
                      <div className="text-[11px] text-[#64736b] mt-0.5 max-w-xs truncate">{c.address}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-[#18251f]">
                      {formatINR(c.totalPurchases)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <span
                        className={`font-bold ${
                          c.outstanding > 0 ? 'text-[#a13529]' : 'text-[#176b4b]'
                        }`}
                      >
                        {formatINR(c.outstanding)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[#64736b]">
                      {formatDateTime(c.lastOrderDate)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/customers/${c.id}`}
                          className="rounded-lg border border-[#e4ebe6] px-2.5 py-1.5 text-[11px] font-semibold text-[#18251f] hover:bg-[#eef6f0]"
                        >
                          Profile
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          aria-label={`Edit ${c.name}`}
                          className="rounded-lg border border-[#e4ebe6] p-1.5 text-[#526158] hover:bg-[#eef6f0] hover:text-[#176b4b]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(c)}
                          aria-label={`Delete ${c.name}`}
                          className="rounded-lg border border-[#f2cbc6] p-1.5 text-[#a13529] hover:bg-[#fdf0ee]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#18251f]/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#e4ebe6] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-[#18251f]">
                {editing ? `Edit ${editing.name}` : 'Add New Customer'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[#64736b] hover:bg-[#f7f9f6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#526158] mb-1">Customer Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ananya Sen"
                  className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-sm outline-none focus:border-[#176b4b]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#526158] mb-1">
                  Phone Number (Test / Synthetic)
                </label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. TEST-9000000004"
                  className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-sm outline-none focus:border-[#176b4b]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#526158] mb-1">Address</label>
                <input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. 19 Salt Lake Sector III, Kolkata"
                  className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-sm outline-none focus:border-[#176b4b]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#526158] mb-1">Preferred Language</label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)}
                  className="w-full rounded-lg border border-[#e4ebe6] px-3 py-2 text-sm outline-none focus:border-[#176b4b]"
                >
                  <option value="en">English</option>
                  <option value="bn">Bengali (বাংলা)</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#e4ebe6] px-4 py-2 text-xs font-semibold text-[#526158]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#176b4b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115239] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#18251f]/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#e4ebe6] p-6 shadow-xl">
            <h2 className="font-display text-lg font-bold text-[#18251f]">Delete Customer?</h2>
            <p className="text-xs text-[#526158] mt-2 leading-relaxed">
              This will permanently remove <strong>{confirmDelete.name}</strong> ({confirmDelete.id}) from the
              ledger, delete their orders/payments/promises, and clear their Geniffy customer memory.
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg border border-[#e4ebe6] px-4 py-2 text-xs font-semibold text-[#526158]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDelete(confirmDelete)}
                className="rounded-lg bg-[#a13529] px-4 py-2 text-xs font-semibold text-white hover:bg-[#822a20] disabled:opacity-50"
              >
                {saving ? 'Deleting...' : 'Delete Customer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
