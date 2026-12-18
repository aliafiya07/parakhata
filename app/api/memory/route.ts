import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { context, correct, forget, remember } from '@/lib/memory';
import { badRequest, isNonEmptyString, notFound, serverError } from '@/lib/api-utils';

export async function GET(req: NextRequest) {
  try {
    const customerId = req.nextUrl.searchParams.get('customerId') || 'c-rina';
    const customer = getRepository().getCustomer(customerId);
    if (!customer) return notFound('Customer not found');

    const snapshot = await context(customer.id);
    return NextResponse.json({ customer, snapshot });
  } catch (err) {
    return serverError(err, 'MemoryGET');
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: unknown;
      customerId?: unknown;
      memoryId?: unknown;
      correction?: unknown;
      text?: unknown;
      category?: unknown;
    };

    if (!isNonEmptyString(body.customerId, 128)) {
      return badRequest('customerId is required.');
    }
    const customer = getRepository().getCustomer(body.customerId);
    if (!customer) return notFound('Customer not found');

    if (body.action === 'correct') {
      const memoryId = Number(body.memoryId);
      if (!Number.isInteger(memoryId) || memoryId <= 0 || !isNonEmptyString(body.correction, 1000)) {
        return badRequest('Valid memoryId and correction text are required.');
      }
      const res = await correct(customer.id, memoryId, body.correction.trim());
      if (!res.ok) {
        return NextResponse.json({ error: res.error || 'Could not correct memory', requestId: res.requestId }, { status: 400 });
      }
      return NextResponse.json(res);
    }

    if (body.action === 'forget') {
      const res = await forget(customer.id);
      if (!res.ok) {
        return NextResponse.json({ error: res.error || 'Could not forget memory', requestId: res.requestId }, { status: 400 });
      }
      return NextResponse.json(res);
    }

    if (body.action === 'remember') {
      if (!isNonEmptyString(body.text, 1000)) {
        return badRequest('Memory note text is required.');
      }
      const category =
        body.category === 'preference' || body.category === 'promise' || body.category === 'payment' || body.category === 'order'
          ? body.category
          : 'preference';
      const res = await remember(customer.id, body.text.trim(), { category });
      if (!res.ok) {
        return NextResponse.json({ error: res.error || 'Could not save memory', requestId: res.requestId }, { status: 400 });
      }
      return NextResponse.json(res);
    }

    return badRequest('Unknown memory action');
  } catch (err) {
    return serverError(err, 'MemoryPOST');
  }
}
