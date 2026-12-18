import { NextRequest, NextResponse } from 'next/server';
import { getRepository, type PromiseStatus } from '@/lib/db';
import { remember } from '@/lib/memory';
import { badRequest, isNonEmptyString, notFound, serverError } from '@/lib/api-utils';

const PROMISE_STATUSES = new Set<PromiseStatus>(['pending', 'collected', 'overdue', 'cancelled']);

export async function GET(req: NextRequest) {
  try {
    const customerId = req.nextUrl.searchParams.get('customerId') || undefined;
    const referenceDate = req.nextUrl.searchParams.get('date') || undefined;
    const promises = getRepository().listPromises({ customerId, referenceDate });
    return NextResponse.json({ promises });
  } catch (err) {
    return serverError(err, 'PromisesGET');
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      customerId?: unknown;
      amount?: unknown;
      promisedDate?: unknown;
      reminderDraft?: unknown;
      note?: unknown;
    };

    if (!isNonEmptyString(body.customerId, 128)) {
      return badRequest('customerId is required.');
    }
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return badRequest('Promised amount must be greater than zero.');
    }
    if (!isNonEmptyString(body.promisedDate, 20) || !/^\d{4}-\d{2}-\d{2}$/.test(body.promisedDate)) {
      return badRequest('promisedDate must be in YYYY-MM-DD format.');
    }

    const repo = getRepository();
    const customer = repo.getCustomer(body.customerId);
    if (!customer) return notFound('Customer not found');

    const promise = repo.createPromise({
      customerId: customer.id,
      amount: Math.round(amount * 100) / 100,
      promisedDate: body.promisedDate,
      reminderDraft: isNonEmptyString(body.reminderDraft, 500) ? body.reminderDraft : undefined,
      note: isNonEmptyString(body.note, 300) ? body.note : undefined,
    });

    const memoryResult = await remember(
      customer.id,
      `Payment promise recorded on ${promise.createdAt}: ${customer.name} promised to pay Rs. ${promise.amount} on ${promise.promisedDate}.`,
      {
        category: 'promise',
        externalId: `promise-${promise.id}`,
        title: `Payment promise ${promise.id}`,
      },
    );

    return NextResponse.json({ promise, memoryResult }, { status: 201 });
  } catch (err) {
    return serverError(err, 'PromisesPOST');
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      id?: unknown;
      status?: unknown;
      promisedDate?: unknown;
      amount?: unknown;
      reminderDraft?: unknown;
      note?: unknown;
    };

    if (!isNonEmptyString(body.id, 128)) {
      return badRequest('Promise id is required.');
    }

    const status =
      typeof body.status === 'string' && PROMISE_STATUSES.has(body.status as PromiseStatus)
        ? (body.status as PromiseStatus)
        : undefined;

    const updated = getRepository().updatePromise(body.id, {
      status,
      promisedDate: isNonEmptyString(body.promisedDate, 20) ? body.promisedDate : undefined,
      amount: body.amount !== undefined && Number.isFinite(Number(body.amount)) ? Number(body.amount) : undefined,
      reminderDraft: typeof body.reminderDraft === 'string' ? body.reminderDraft : undefined,
      note: typeof body.note === 'string' ? body.note : undefined,
    });

    if (!updated) return notFound('Payment promise not found');
    return NextResponse.json({ promise: updated });
  } catch (err) {
    return serverError(err, 'PromisesPATCH');
  }
}
