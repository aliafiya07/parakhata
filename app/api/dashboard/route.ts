import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { serverError } from '@/lib/api-utils';

export async function GET(req: NextRequest) {
  try {
    const date = req.nextUrl.searchParams.get('date') || undefined;
    const repo = getRepository();
    const dashboard = repo.getDashboardData(date);
    return NextResponse.json(dashboard);
  } catch (err) {
    return serverError(err, 'DashboardGET');
  }
}
