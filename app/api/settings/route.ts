import { NextRequest, NextResponse } from 'next/server';
import { getDefaultShopId, getRepository, type SupportedLanguage } from '@/lib/db';
import { isGeniffyConfigured } from '@/lib/memory';
import { badRequest, serverError } from '@/lib/api-utils';

export async function GET() {
  try {
    const repo = getRepository();
    const shop = repo.getShop();
    const products = repo.listProducts();
    return NextResponse.json({
      shop,
      products,
      geniffy: {
        configured: isGeniffyConfigured(),
        shopSpace: getDefaultShopId(),
      },
    });
  } catch (err) {
    return serverError(err, 'SettingsGET');
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      name?: unknown;
      location?: unknown;
      defaultLanguage?: unknown;
    };

    const defaultLanguage: SupportedLanguage | undefined =
      body.defaultLanguage === 'en' || body.defaultLanguage === 'bn' || body.defaultLanguage === 'hi'
        ? body.defaultLanguage
        : undefined;

    if (body.name !== undefined && (typeof body.name !== 'string' || !body.name.trim())) {
      return badRequest('Shop name cannot be empty.');
    }
    if (body.location !== undefined && (typeof body.location !== 'string' || !body.location.trim())) {
      return badRequest('Location cannot be empty.');
    }

    const shop = getRepository().updateShop({
      name: typeof body.name === 'string' ? body.name : undefined,
      location: typeof body.location === 'string' ? body.location : undefined,
      defaultLanguage,
    });

    return NextResponse.json({ shop });
  } catch (err) {
    return serverError(err, 'SettingsPATCH');
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { action?: unknown };
    if (body.action === 'reset_demo') {
      getRepository().resetDemoData();
      return NextResponse.json({ ok: true, message: 'Demo database reset to baseline test data.' });
    }
    return badRequest('Unknown settings action');
  } catch (err) {
    return serverError(err, 'SettingsPOST');
  }
}
