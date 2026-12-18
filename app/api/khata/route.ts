import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { context, correct, forget, recall, remember } from '@/lib/memory';
import { buildOrderDraft } from '@/lib/orders/parser';
import { badRequest, notFound, serverError } from '@/lib/api-utils';

export async function GET(req: NextRequest) {
  try {
    const customerId = req.nextUrl.searchParams.get('customerId') || 'c-rina';
    const repo = getRepository();
    const profile = repo.getCustomerProfile(customerId);
    if (!profile) return notFound('Unknown test customer');

    const snapshot = await context(customerId);
    const today = profile.orders.filter((o) => o.status !== 'cancelled' && o.deliveryStatus !== 'delivered');

    return NextResponse.json({
      customer: profile.customer,
      orders: profile.orders,
      payments: profile.payments,
      promises: profile.promises,
      due: profile.customer.outstanding,
      memory: snapshot.summary,
      memorySnapshot: snapshot,
      today,
    });
  } catch (err) {
    return serverError(err, 'KhataGET');
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: string;
      customerId?: string;
      message?: string;
      amount?: number;
      memoryId?: number;
      correction?: string;
      confirm?: boolean;
    };

    if (!body.customerId) return badRequest('customerId is required');
    const repo = getRepository();
    const customer = repo.getCustomer(body.customerId);
    if (!customer) return notFound('Unknown test customer');

    if (body.action === 'order') {
      const message = String(body.message || '');
      const recalled = await recall(customer.id, message);
      const prior = repo.getLatestConfirmedOrder(customer.id);
      const draft = buildOrderDraft({
        message,
        products: repo.listProducts(),
        memoryTexts: recalled.available
          ? [recalled.briefing, recalled.contextText, ...recalled.memories.map((m) => m.text)]
          : [],
        fallbackOrderItems: prior?.items || [],
        geniffyConfigured: recalled.configured,
      });

      if (!draft.items.length) {
        return badRequest('Could not identify quantities. Try "2 kg atta, 1 L mustard oil".', {
          briefing: recalled.briefing,
        });
      }

      if (body.confirm === false) {
        return NextResponse.json({ draft, briefing: recalled.briefing, due: customer.outstanding });
      }

      const order = repo.createOrder({
        customerId: customer.id,
        originalMessage: draft.originalMessage,
        language: draft.detectedLanguage,
        items: draft.items,
        total: draft.total,
        status: 'confirmed',
        deliveryStatus: 'scheduled',
      });
      const due = repo.getCustomerBalance(customer.id);
      await remember(
        customer.id,
        `Confirmed order ${order.id} on ${order.createdAt}: ${order.items.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(', ')}. Total Rs. ${order.total}. Outstanding Rs. ${due}.`,
        { category: 'order', externalId: `order-${order.id}` },
      );
      return NextResponse.json({ order, briefing: recalled.briefing, due });
    }

    if (body.action === 'payment') {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return badRequest('Enter a valid payment amount');
      }
      const res = repo.recordPayment({
        customerId: customer.id,
        amount,
        method: 'cash',
        note: 'Payment recorded via khata endpoint',
      });
      await remember(
        customer.id,
        `Payment received on ${res.payment.createdAt}: Rs. ${amount}. Outstanding balance is now Rs. ${res.outstanding}.`,
        { category: 'payment', externalId: `payment-${res.payment.id}` },
      );
      return NextResponse.json({ due: res.outstanding, payment: res.payment });
    }

    if (body.action === 'correct') {
      if (!body.memoryId || !body.correction) {
        return badRequest('Memory ID and correction text are required');
      }
      const res = await correct(customer.id, body.memoryId, body.correction);
      return NextResponse.json(res);
    }

    if (body.action === 'forget') {
      const res = await forget(customer.id);
      return NextResponse.json(res);
    }

    return badRequest('Unknown action');
  } catch (err) {
    return serverError(err, 'KhataPOST');
  }
}
