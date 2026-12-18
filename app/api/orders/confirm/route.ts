import { NextRequest, NextResponse } from 'next/server';
import { getRepository, type OrderItem, type SupportedLanguage } from '@/lib/db';
import { remember } from '@/lib/memory';
import { badRequest, isNonEmptyString, notFound, serverError } from '@/lib/api-utils';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      orderId?: unknown;
      customerId?: unknown;
      originalMessage?: unknown;
      language?: unknown;
      items?: unknown;
      dueDate?: unknown;
      deliveryAddress?: unknown;
    };

    if (!isNonEmptyString(body.customerId, 128)) {
      return badRequest('customerId is required.');
    }

    const repo = getRepository();
    const customer = repo.getCustomer(body.customerId);
    if (!customer) return notFound('Customer not found');

    if (isNonEmptyString(body.orderId, 128)) {
      const existing = repo.getOrder(body.orderId);
      if (!existing || existing.customerId !== customer.id) {
        return notFound('Pending order not found for this customer');
      }
      const confirmed = repo.updateOrderStatus(existing.id, { status: 'confirmed' })!;
      const newBalance = repo.getCustomerBalance(customer.id);
      const memoryResult = await remember(
        customer.id,
        `Confirmed order ${confirmed.id} on ${confirmed.confirmedAt || confirmed.createdAt}: ${confirmed.items.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(', ')}. Total Rs. ${confirmed.total}. Original message: "${confirmed.originalMessage}". Current outstanding balance: Rs. ${newBalance}.`,
        {
          category: 'order',
          externalId: `order-${confirmed.id}`,
          title: `Confirmed order ${confirmed.id}`,
        },
      );
      return NextResponse.json({ order: confirmed, outstanding: newBalance, memoryResult });
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return badRequest('At least one order item is required to confirm an order.');
    }

    const sanitizedItems: OrderItem[] = [];
    for (const raw of body.items) {
      const item = raw as Partial<OrderItem>;
      const qty = Number(item.qty);
      const unitPrice = Number(item.unitPrice ?? 50);
      if (!isNonEmptyString(item.name, 100) || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) {
        return badRequest('Each order item must have a valid name, positive quantity, and non-negative unit price.');
      }
      const unit = isNonEmptyString(item.unit, 20) ? item.unit.trim() : 'pcs';
      const roundedQty = Math.round(qty * 100) / 100;
      const roundedPrice = Math.round(unitPrice * 100) / 100;
      sanitizedItems.push({
        name: item.name.trim(),
        qty: roundedQty,
        unit,
        unitPrice: roundedPrice,
        lineTotal: Math.round(roundedQty * roundedPrice * 100) / 100,
      });
    }

    const total = Math.round(sanitizedItems.reduce((sum, i) => sum + i.lineTotal, 0) * 100) / 100;
    const language: SupportedLanguage =
      body.language === 'bn' || body.language === 'hi' ? body.language : 'en';

    const order = repo.createOrder({
      customerId: customer.id,
      originalMessage: isNonEmptyString(body.originalMessage, 1500)
        ? body.originalMessage.trim()
        : sanitizedItems.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(', '),
      language,
      items: sanitizedItems,
      total,
      status: 'confirmed',
      deliveryStatus: 'scheduled',
      deliveryAddress: isNonEmptyString(body.deliveryAddress, 250)
        ? body.deliveryAddress.trim()
        : customer.address,
      dueDate: isNonEmptyString(body.dueDate, 20) ? body.dueDate.trim() : undefined,
    });

    const newBalance = repo.getCustomerBalance(customer.id);
    const memoryResult = await remember(
      customer.id,
      `Confirmed order ${order.id} on ${order.confirmedAt || order.createdAt}: ${order.items.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(', ')}. Total Rs. ${order.total}. Original message: "${order.originalMessage}". Current outstanding balance: Rs. ${newBalance}.`,
      {
        category: 'order',
        externalId: `order-${order.id}`,
        title: `Confirmed order ${order.id}`,
      },
    );

    return NextResponse.json({ order, outstanding: newBalance, memoryResult }, { status: 201 });
  } catch (err) {
    return serverError(err, 'OrdersConfirmPOST');
  }
}
