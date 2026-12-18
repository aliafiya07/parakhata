import { NextRequest, NextResponse } from 'next/server';
import { getRepository, type OrderStatus } from '@/lib/db';
import { serverError } from '@/lib/api-utils';

const VALID_STATUSES = new Set<OrderStatus>(['pending', 'confirmed', 'completed', 'cancelled']);

export async function GET(req: NextRequest) {
  try {
    const customerId = req.nextUrl.searchParams.get('customerId') || undefined;
    const rawStatus = req.nextUrl.searchParams.get('status') || undefined;
    const status = rawStatus && VALID_STATUSES.has(rawStatus as OrderStatus) ? (rawStatus as OrderStatus) : undefined;

    const repo = getRepository();
    const orders = repo.listOrders({ customerId, status });
    const products = repo.listProducts();
    return NextResponse.json({ orders, products });
  } catch (err) {
    return serverError(err, 'OrdersGET');
  }
}
