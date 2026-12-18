import { NextResponse } from 'next/server';
import { getDefaultShopId, getRepository } from '@/lib/db';
import { isGeniffyConfigured } from '@/lib/memory';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const shop = getRepository().getShop();
    return NextResponse.json({
      status: 'ok',
      shopId: getDefaultShopId(),
      shopName: shop.name,
      db: 'sqlite',
      geniffyConfigured: isGeniffyConfigured(),
      node: process.version,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: 'error',
        error: err instanceof Error ? err.message : 'Health check failed',
      },
      { status: 503 },
    );
  }
}
