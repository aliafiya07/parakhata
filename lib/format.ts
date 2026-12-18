export function formatINR(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const d = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function statusBadgeClass(status: string): string {
  switch (status) {
    case 'confirmed':
    case 'out_for_delivery':
    case 'upcoming':
      return 'bg-[#eef6f0] text-[#176b4b] border-[#d5e9dc]';
    case 'completed':
    case 'delivered':
    case 'collected':
    case 'paid':
      return 'bg-[#e6f4ea] text-[#115239] border-[#b7dfc5]';
    case 'pending':
    case 'scheduled':
      return 'bg-[#fef7e6] text-[#946200] border-[#f5dfa6]';
    case 'overdue':
    case 'cancelled':
      return 'bg-[#fdf0ee] text-[#a13529] border-[#f2cbc6]';
    case 'correction':
      return 'bg-[#f1f5f9] text-[#334155] border-[#cbd5e1]';
    default:
      return 'bg-[#f4f6f5] text-[#526158] border-[#e4ebe6]';
  }
}
