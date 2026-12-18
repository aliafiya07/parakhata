import { Geniffy, GeniffyError, type Memory } from 'geniffy';
import { getDefaultShopId, getRepository } from './db';

const SAFE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

let cachedKey: string | undefined;
let cachedClient: Geniffy | null = null;

function getGeniffyClient(): Geniffy | null {
  const apiKey = process.env.GENIFFY_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new Geniffy({ apiKey, timeout: 25000, maxRetries: 2 });
  }
  return cachedClient;
}

export function isGeniffyConfigured(): boolean {
  return Boolean(process.env.GENIFFY_API_KEY?.trim());
}

function assertValidCustomer(customerId: string, shopId: string): string {
  if (!SAFE_ID_RE.test(customerId)) {
    throw new Error('Invalid customer identifier');
  }
  const customer = getRepository().getCustomer(customerId, shopId);
  if (!customer) {
    throw new Error(`Unknown customer: ${customerId}`);
  }
  return customer.id;
}

function logGeniffyFailure(operation: string, err: unknown, contextInfo: Record<string, string | number>) {
  const ge = err as Partial<GeniffyError> & { message?: string };
  console.error('[GeniffyError]', {
    operation,
    message: ge?.message || String(err),
    status: ge?.status ?? null,
    code: ge?.code ?? null,
    requestId: ge?.requestId || 'unavailable',
    ...contextInfo,
  });
}

function extractRequestId(err: unknown): string | undefined {
  const ge = err as Partial<GeniffyError>;
  return ge?.requestId;
}

export interface CustomerMemoryRecord {
  id: number;
  text: string;
  kind: string;
  status: string;
  learnedAt: string | null;
  category: string;
}

export interface RecallResult {
  configured: boolean;
  available: boolean;
  shopSpace: string;
  customerId: string;
  briefing: string;
  contextText: string;
  memories: CustomerMemoryRecord[];
  error?: string;
  requestId?: string;
}

export interface ContextSnapshot {
  configured: boolean;
  available: boolean;
  shopSpace: string;
  customerId: string;
  summary: string;
  memories: CustomerMemoryRecord[];
  categorized: {
    frequentItems: CustomerMemoryRecord[];
    previousPurchases: CustomerMemoryRecord[];
    preferences: CustomerMemoryRecord[];
    paymentPromises: CustomerMemoryRecord[];
    payments: CustomerMemoryRecord[];
  };
  error?: string;
  requestId?: string;
}

export interface RememberOptions {
  title?: string;
  category?: 'order' | 'payment' | 'promise' | 'preference';
  externalId?: string;
  shopId?: string;
  waitForLearning?: boolean;
}

/**
 * One Geniffy space per shop. Customers are strictly isolated inside the shop
 * space via customer/project labels and server-side customer validation.
 */
export function space_for(shopId = getDefaultShopId()): Geniffy | null {
  if (!SAFE_ID_RE.test(shopId)) {
    throw new Error('Invalid shop space identifier');
  }
  const client = getGeniffyClient();
  if (!client) return null;
  return client.space(shopId);
}

function toRecord(m: Memory): CustomerMemoryRecord {
  const catLabel = m.source?.labels?.category;
  let category = catLabel || 'general';
  if (category === 'general') {
    const lower = m.text.toLowerCase();
    if (/promise|promised|due on/.test(lower)) category = 'promise';
    else if (/payment|paid|settled|collected/.test(lower)) category = 'payment';
    else if (/prefer|always|usual|favourite|favorite|language/.test(lower)) category = 'preference';
    else if (/order|ordered|atta|rice|oil|sugar|dal|potato|onion/.test(lower)) category = 'order';
  }
  return {
    id: m.id,
    text: m.text,
    kind: m.kind,
    status: m.status,
    learnedAt: m.learned_at || m.said_at || null,
    category,
  };
}

function filterMemoriesForCustomer(memories: Memory[], customerId: string): Memory[] {
  return memories.filter((m) => {
    const labelCustomer = m.source?.labels?.customer;
    const labelProject = m.source?.labels?.project;
    if (labelCustomer || labelProject) {
      return labelCustomer === customerId || labelProject === customerId;
    }
    return false;
  });
}

export async function recall(
  customerId: string,
  cue: string,
  shopId = getDefaultShopId(),
): Promise<RecallResult> {
  const validCustomerId = assertValidCustomer(customerId, shopId);
  const mem = space_for(shopId);

  if (!mem) {
    return {
      configured: false,
      available: false,
      shopSpace: shopId,
      customerId: validCustomerId,
      briefing: 'Geniffy is not configured. Set GENIFFY_API_KEY in .env.local to enable long-term memory.',
      contextText: '',
      memories: [],
    };
  }

  try {
    const [briefingText, ctxFull, page] = await Promise.all([
      mem.briefing({ project: validCustomerId, cue: cue || 'Latest confirmed order and balance' }),
      mem.contextFull(cue || 'Previous orders, preferences, payments, and payment promises', {
        labels: { customer: validCustomerId },
        withSources: true,
        limit: 12,
      }),
      mem.memories.list({ labels: { customer: validCustomerId }, limit: 25 }),
    ]);

    const isolatedMemories = filterMemoriesForCustomer(
      page.memories.length ? page.memories : ctxFull.memories,
      validCustomerId,
    );

    return {
      configured: true,
      available: true,
      shopSpace: shopId,
      customerId: validCustomerId,
      briefing: briefingText,
      contextText: ctxFull.context,
      memories: isolatedMemories.map(toRecord),
    };
  } catch (err) {
    logGeniffyFailure('recall', err, { shopId, customerId: validCustomerId });
    return {
      configured: true,
      available: false,
      shopSpace: shopId,
      customerId: validCustomerId,
      briefing: 'Geniffy memory service is temporarily unavailable. Using local ledger fallback.',
      contextText: '',
      memories: [],
      error: err instanceof Error ? err.message : 'Geniffy recall failed',
      requestId: extractRequestId(err),
    };
  }
}

export async function remember(
  customerId: string,
  text: string,
  opts: RememberOptions = {},
): Promise<{ ok: boolean; sourceId?: string; error?: string; requestId?: string }> {
  const shopId = opts.shopId || getDefaultShopId();
  const validCustomerId = assertValidCustomer(customerId, shopId);
  const mem = space_for(shopId);
  if (!mem) {
    return { ok: false, error: 'GENIFFY_API_KEY is not configured' };
  }

  try {
    const source = await mem.memories.add({
      text,
      title: opts.title || `ParaKhata ${opts.category || 'activity'} — ${validCustomerId}`,
      externalId: opts.externalId,
      timezone: 'Asia/Kolkata',
      labels: {
        shop: shopId,
        customer: validCustomerId,
        project: validCustomerId,
        category: opts.category || 'order',
      },
    });

    if (opts.waitForLearning) {
      await mem.sources.wait(source.id, { timeoutMs: 20000 });
    }

    return { ok: true, sourceId: source.id };
  } catch (err) {
    logGeniffyFailure('remember', err, { shopId, customerId: validCustomerId });
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Geniffy remember failed',
      requestId: extractRequestId(err),
    };
  }
}

export async function correct(
  customerId: string,
  memoryId: number,
  text: string,
  shopId = getDefaultShopId(),
): Promise<{ ok: boolean; corrected?: boolean; sourceId?: string; error?: string; requestId?: string }> {
  const validCustomerId = assertValidCustomer(customerId, shopId);
  const mem = space_for(shopId);
  if (!mem) {
    return { ok: false, error: 'GENIFFY_API_KEY is not configured' };
  }

  try {
    // Enforce logical customer ownership before correcting a memory ID.
    const detail = await mem.memories.get(memoryId);
    const owner = detail.memory.source?.labels?.customer || detail.memory.source?.labels?.project;
    if (owner !== validCustomerId) {
      return { ok: false, error: 'Memory record does not belong to this customer' };
    }

    const res = await mem.memories.correct(memoryId, text);
    return { ok: true, corrected: res.corrected, sourceId: res.source.id };
  } catch (err) {
    logGeniffyFailure('correct', err, { shopId, customerId: validCustomerId, memoryId });
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Geniffy correct failed',
      requestId: extractRequestId(err),
    };
  }
}

export async function context(
  customerId: string,
  query = 'Previous orders, frequently ordered items, preferences, payments, and payment promises.',
  shopId = getDefaultShopId(),
): Promise<ContextSnapshot> {
  const validCustomerId = assertValidCustomer(customerId, shopId);
  const mem = space_for(shopId);

  if (!mem) {
    return {
      configured: false,
      available: false,
      shopSpace: shopId,
      customerId: validCustomerId,
      summary: 'Geniffy is not configured. Set GENIFFY_API_KEY in .env.local to inspect long-term customer memory.',
      memories: [],
      categorized: {
        frequentItems: [],
        previousPurchases: [],
        preferences: [],
        paymentPromises: [],
        payments: [],
      },
    };
  }

  try {
    const [ctxFull, page] = await Promise.all([
      mem.contextFull(query, {
        labels: { customer: validCustomerId },
        withSources: true,
        limit: 20,
      }),
      mem.memories.list({ labels: { customer: validCustomerId }, limit: 50 }),
    ]);

    const rawList = page.memories.length ? page.memories : ctxFull.memories;
    const isolated = filterMemoriesForCustomer(rawList, validCustomerId).map(toRecord);

    const categorized = {
      frequentItems: isolated.filter(
        (m) => m.category === 'order' || /frequent|usual|regular|often/i.test(m.text),
      ),
      previousPurchases: isolated.filter((m) => m.category === 'order'),
      preferences: isolated.filter(
        (m) => m.category === 'preference' || m.kind === 'pref',
      ),
      paymentPromises: isolated.filter(
        (m) => m.category === 'promise' || /promise|promised|due/i.test(m.text),
      ),
      payments: isolated.filter((m) => m.category === 'payment'),
    };

    return {
      configured: true,
      available: true,
      shopSpace: shopId,
      customerId: validCustomerId,
      summary: ctxFull.context,
      memories: isolated,
      categorized,
    };
  } catch (err) {
    logGeniffyFailure('context', err, { shopId, customerId: validCustomerId });
    return {
      configured: true,
      available: false,
      shopSpace: shopId,
      customerId: validCustomerId,
      summary: 'Unable to reach Geniffy right now. Local khata records remain intact.',
      memories: [],
      categorized: {
        frequentItems: [],
        previousPurchases: [],
        preferences: [],
        paymentPromises: [],
        payments: [],
      },
      error: err instanceof Error ? err.message : 'Geniffy context failed',
      requestId: extractRequestId(err),
    };
  }
}

export async function forget(
  customerId: string,
  shopId = getDefaultShopId(),
): Promise<{ ok: boolean; deletedSources: number; error?: string; requestId?: string }> {
  const validCustomerId = assertValidCustomer(customerId, shopId);
  const mem = space_for(shopId);
  if (!mem) {
    return { ok: false, deletedSources: 0, error: 'GENIFFY_API_KEY is not configured' };
  }

  try {
    // Delete only sources belonging to this customer inside the shop's shared space.
    const deletedSources = await mem.sources.deleteLabelled({ customer: validCustomerId });
    return { ok: true, deletedSources };
  } catch (err) {
    logGeniffyFailure('forget', err, { shopId, customerId: validCustomerId });
    return {
      ok: false,
      deletedSources: 0,
      error: err instanceof Error ? err.message : 'Geniffy forget failed',
      requestId: extractRequestId(err),
    };
  }
}
