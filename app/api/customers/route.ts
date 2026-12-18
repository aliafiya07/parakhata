import { NextRequest, NextResponse } from 'next/server';
import { getRepository, type SupportedLanguage } from '@/lib/db';
import { badRequest, isNonEmptyString, serverError } from '@/lib/api-utils';

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams.get('q')?.trim().toLowerCase() || '';
    const repo = getRepository();
    let customers = repo.listCustomers();
    if (q) {
      customers = customers.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q),
      );
    }
    return NextResponse.json({ customers });
  } catch (err) {
    return serverError(err, 'CustomersGET');
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      name?: unknown;
      phone?: unknown;
      address?: unknown;
      preferredLanguage?: unknown;
    };

    if (!isNonEmptyString(body.name, 120)) {
      return badRequest('Customer name is required (1–120 characters).');
    }
    if (!isNonEmptyString(body.phone, 40)) {
      return badRequest('Phone number is required (1–40 characters).');
    }
    if (!isNonEmptyString(body.address, 250)) {
      return badRequest('Address is required (1–250 characters).');
    }

    const lang =
      body.preferredLanguage === 'bn' || body.preferredLanguage === 'hi'
        ? (body.preferredLanguage as SupportedLanguage)
        : 'en';

    const customer = getRepository().createCustomer({
      name: body.name,
      phone: body.phone,
      address: body.address,
      preferredLanguage: lang,
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (err) {
    return serverError(err, 'CustomersPOST');
  }
}
