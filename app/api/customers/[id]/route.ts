import { NextRequest, NextResponse } from 'next/server';
import { getRepository, type SupportedLanguage } from '@/lib/db';
import { forget } from '@/lib/memory';
import { badRequest, notFound, serverError } from '@/lib/api-utils';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const profile = getRepository().getCustomerProfile(id);
    if (!profile) return notFound('Customer not found');
    return NextResponse.json(profile);
  } catch (err) {
    return serverError(err, 'CustomerProfileGET');
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      name?: unknown;
      phone?: unknown;
      address?: unknown;
      preferredLanguage?: unknown;
    };

    if (body.name !== undefined && (typeof body.name !== 'string' || !body.name.trim())) {
      return badRequest('Customer name cannot be empty.');
    }
    if (body.phone !== undefined && (typeof body.phone !== 'string' || !body.phone.trim())) {
      return badRequest('Phone cannot be empty.');
    }
    if (body.address !== undefined && (typeof body.address !== 'string' || !body.address.trim())) {
      return badRequest('Address cannot be empty.');
    }

    const preferredLanguage =
      body.preferredLanguage === 'en' || body.preferredLanguage === 'bn' || body.preferredLanguage === 'hi'
        ? (body.preferredLanguage as SupportedLanguage)
        : undefined;

    const updated = getRepository().updateCustomer(id, {
      name: typeof body.name === 'string' ? body.name : undefined,
      phone: typeof body.phone === 'string' ? body.phone : undefined,
      address: typeof body.address === 'string' ? body.address : undefined,
      preferredLanguage,
    });

    if (!updated) return notFound('Customer not found');
    return NextResponse.json({ customer: updated });
  } catch (err) {
    return serverError(err, 'CustomerPATCH');
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const repo = getRepository();
    const existing = repo.getCustomer(id);
    if (!existing) return notFound('Customer not found');

    // Clean up Geniffy memory for this customer inside the shop space before removing from DB
    await forget(id);
    const deleted = repo.deleteCustomer(id);
    return NextResponse.json({ deleted });
  } catch (err) {
    return serverError(err, 'CustomerDELETE');
  }
}
