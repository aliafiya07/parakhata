import { NextResponse } from 'next/server';

export function badRequest(message: string, details?: unknown) {
  return NextResponse.json({ error: message, details }, { status: 400 });
}

export function notFound(message = 'Record not found') {
  return NextResponse.json({ error: message }, { status: 404 });
}

export function serverError(err: unknown, contextLabel = 'API') {
  const e = err as Error & { requestId?: string };
  console.error(`[${contextLabel}Error]`, e?.message || err, 'requestId:', e?.requestId || 'unavailable');
  return NextResponse.json(
    { error: 'Unable to complete the request. Please check server logs.' },
    { status: 500 },
  );
}

export function isNonEmptyString(val: unknown, maxLen = 500): val is string {
  return typeof val === 'string' && val.trim().length > 0 && val.trim().length <= maxLen;
}
