'use client';

import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DailySeriesPoint } from '@/lib/db/types';

export function SalesChart({ data }: { data: DailySeriesPoint[] }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="h-64 flex items-center justify-center rounded-xl bg-[#f7f9f6] text-xs text-[#64736b]">
        Loading chart...
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e4ebe6" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#64736b' }}
            axisLine={{ stroke: '#e4ebe6' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#64736b' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `₹${v}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#ffffff',
              borderColor: '#e4ebe6',
              borderRadius: '10px',
              fontSize: '12px',
              color: '#18251f',
            }}
            formatter={(value) => [`₹${Number(value ?? 0).toLocaleString('en-IN')}`, undefined]}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="sales" name="Confirmed Sales" fill="#176b4b" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          <Bar dataKey="collections" name="Payments Collected" fill="#7ab396" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
