import { NextRequest, NextResponse } from 'next/server';
import { getRepository, type DeliveryStatus, type OrderStatus } from '@/lib/db';
import { remember } from '@/lib/memory';
import { badRequest, notFound, serverError } from '@/lib/api-utils';

const ORDER_STATUSES = new Set<OrderStatus>(['pending', 'confirmed', 'completed', 'cancelled']);
const DELIVERY_STATUSES = new Set<DeliveryStatus>(['scheduled', 'out_for_delivery', 'delivered']);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as { status?: unknown; deliveryStatus?: unknown };

    const status =
      typeof body.status === 'string' && ORDER_STATUSES.has(body.status as OrderStatus)
        ? (body.status as OrderStatus)
        : undefined;
    const deliveryStatus =
      typeof body.deliveryStatus === 'string' && DELIVERY_STATUSES.has(body.deliveryStatus as DeliveryStatus)
        ? (body.deliveryStatus as DeliveryStatus)
        : undefined;

    if (!status && !deliveryStatus) {
      return badRequest('Provide a valid status or deliveryStatus.');
    }

    const repo = getRepository();
    const before = repo.getOrder(id);
    if (!before) return notFound('Order not found');

    const updated = repo.updateOrderStatus(id, { status, deliveryStatus })!;
    const balance = repo.getCustomerBalance(updated.customerId);

    // If a pending draft just became confirmed, persist that confirmed order to Geniffy.
    if (before.status === 'pending' && (updated.status === 'confirmed' || updated.status === 'completed')) {
      await remember(
        updated.customerId,
        `Confirmed order ${updated.id} on ${updated.confirmedAt || updated.createdAt}: ${updated.items.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(', ')}. Total Rs. ${updated.total}. Outstanding balance: Rs. ${balance}.`,
        {
          category: 'order',
          externalId: `order-${updated.id}`,
          title: `Confirmed order ${updated.id}`,
        },
      );
    }

    return NextResponse.json({ order: updated, outstanding: balance });
  } catch (err) {
    return serverError(err, 'OrderPATCH');
  }
}
