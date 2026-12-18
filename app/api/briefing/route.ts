import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { serverError } from '@/lib/api-utils';

export async function GET(req: NextRequest) {
  try {
    const date = req.nextUrl.searchParams.get('date') || undefined;
    const briefing = getRepository().getDailyBriefing(date);
    return NextResponse.json(briefing);
  } catch (err) {
    return serverError(err, 'BriefingGET');
  }
}
