import { NextRequest, NextResponse } from 'next/server';
import { getRepository, type PaymentMethod } from '@/lib/db';
import { remember } from '@/lib/memory';
import { badRequest, isNonEmptyString, notFound, serverError } from '@/lib/api-utils';

const METHODS = new Set<PaymentMethod>(['cash', 'upi', 'card', 'adjustment']);

export async function GET(req: NextRequest) {
  try {
    const customerId = req.nextUrl.searchParams.get('customerId') || undefined;
    const repo = getRepository();
    const payments = repo.listPayments({ customerId });
    const customers = repo.listCustomers();
    return NextResponse.json({ payments, customers });
  } catch (err) {
    return serverError(err, 'PaymentsGET');
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      customerId?: unknown;
      orderId?: unknown;
      amount?: unknown;
      method?: unknown;
      idempotencyKey?: unknown;
      note?: unknown;
      isCorrection?: unknown;
      correctsPaymentId?: unknown;
    };

    if (!isNonEmptyString(body.customerId, 128)) {
      return badRequest('customerId is required.');
    }

    const amount = Number(body.amount);
    const isCorrection = body.isCorrection === true;

    if (!Number.isFinite(amount) || (!isCorrection && amount <= 0) || (isCorrection && amount === 0)) {
      return badRequest(
        isCorrection
          ? 'Correction amount must be a non-zero number.'
          : 'Payment amount must be greater than zero.',
      );
    }

    const method: PaymentMethod =
      typeof body.method === 'string' && METHODS.has(body.method as PaymentMethod)
        ? (body.method as PaymentMethod)
        : isCorrection
          ? 'adjustment'
          : 'cash';

    const repo = getRepository();
    const customer = repo.getCustomer(body.customerId);
    if (!customer) return notFound('Customer not found');

    const result = repo.recordPayment({
      customerId: customer.id,
      orderId: isNonEmptyString(body.orderId, 128) ? body.orderId : null,
      amount: Math.round(amount * 100) / 100,
      method,
      idempotencyKey: isNonEmptyString(body.idempotencyKey, 128) ? body.idempotencyKey : null,
      note: isNonEmptyString(body.note, 300) ? body.note.trim() : undefined,
      isCorrection,
      correctsPaymentId: isNonEmptyString(body.correctsPaymentId, 128) ? body.correctsPaymentId : null,
    });

    if (result.duplicate) {
      return NextResponse.json({
        ...result,
        message: 'Duplicate payment submission prevented; existing payment returned.',
      });
    }

    const memoryResult = await remember(
      customer.id,
      `${isCorrection ? 'Payment correction' : 'Payment received'} on ${result.payment.createdAt}: Rs. ${result.payment.amount} (${result.payment.method}). Note: ${result.payment.note}. Remaining outstanding balance: Rs. ${result.outstanding}.`,
      {
        category: 'payment',
        externalId: `payment-${result.payment.id}`,
        title: `${isCorrection ? 'Payment correction' : 'Payment'} ${result.payment.id}`,
      },
    );

    return NextResponse.json({ ...result, memoryResult }, { status: 201 });
  } catch (err) {
    return serverError(err, 'PaymentsPOST');
  }
}
