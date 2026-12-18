import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { recall, remember } from '@/lib/memory';
import { buildOrderDraft } from '@/lib/orders/parser';
import { badRequest, isNonEmptyString, notFound, serverError } from '@/lib/api-utils';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      customerId?: unknown;
      message?: unknown;
      saveAsPending?: unknown;
    };

    if (!isNonEmptyString(body.customerId, 128)) {
      return badRequest('customerId is required.');
    }
    if (!isNonEmptyString(body.message, 1500)) {
      return badRequest('Order message is required.');
    }

    const repo = getRepository();
    const customer = repo.getCustomer(body.customerId);
    if (!customer) return notFound('Customer not found');

    // 1. Recall from Geniffy BEFORE interpreting the customer's message.
    const recalled = await recall(customer.id, body.message);
    const latestConfirmed = repo.getLatestConfirmedOrder(customer.id);

    // Bootstrap already-confirmed historical ledger order into Geniffy if empty on first run.
    if (recalled.configured && recalled.available && recalled.memories.length === 0 && latestConfirmed) {
      await remember(
        customer.id,
        `Confirmed order ${latestConfirmed.id} on ${latestConfirmed.createdAt}: ${latestConfirmed.items.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(', ')}. Total Rs. ${latestConfirmed.total}.`,
        {
          category: 'order',
          externalId: `order-${latestConfirmed.id}`,
          title: `Confirmed order ${latestConfirmed.id}`,
        },
      );
    }

    const memoryTexts = recalled.available
      ? [recalled.briefing, recalled.contextText, ...recalled.memories.map((m) => m.text)]
      : [];

    const products = repo.listProducts();
    const draft = buildOrderDraft({
      message: body.message,
      products,
      memoryTexts,
      fallbackOrderItems: latestConfirmed?.items || [],
      geniffyConfigured: recalled.configured,
    });

    let pendingOrder = null;
    if (body.saveAsPending === true && draft.items.length > 0) {
      pendingOrder = repo.createOrder({
        customerId: customer.id,
        originalMessage: draft.originalMessage,
        language: draft.detectedLanguage,
        items: draft.items,
        total: draft.total,
        status: 'pending',
        deliveryStatus: 'scheduled',
      });
    }

    return NextResponse.json({
      draft,
      pendingOrder,
      customer,
      previousBalance: customer.outstanding,
      recall: {
        configured: recalled.configured,
        available: recalled.available,
        shopSpace: recalled.shopSpace,
        briefing: recalled.briefing,
        memories: recalled.memories,
        error: recalled.error,
        requestId: recalled.requestId,
      },
    });
  } catch (err) {
    return serverError(err, 'OrdersDraftPOST');
  }
}
