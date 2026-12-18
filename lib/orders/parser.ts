import type { OrderItem, Product, SupportedLanguage } from '@/lib/db/types';

export interface ParsedOrderDraft {
  originalMessage: string;
  normalizedMessage: string;
  detectedLanguage: SupportedLanguage;
  referencesPreviousOrder: boolean;
  usedMemorySource: 'geniffy' | 'ledger_fallback' | 'none';
  items: OrderItem[];
  removedItems: string[];
  total: number;
  warnings: string[];
  translationNote: string;
}

const BENGALI_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

export function normalizeDigits(input: string): string {
  return input
    .replace(/[০-৯]/g, (ch) => BENGALI_DIGITS[ch] ?? ch)
    .replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

export function detectLanguage(text: string): SupportedLanguage {
  if (/[\u0980-\u09FF]/.test(text)) return 'bn';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  return 'en';
}

const REPEAT_PATTERNS = [
  /same as (last week|last time|last order|last|usual|before|previous)/i,
  /repeat (my )?(last|previous) order/i,
  /গত\s*(সপ্তাহের|বারের|দিনের)\s*মতো(ই)?/,
  /আগের\s*(অর্ডারের\s*)?মতো(ই)?/,
  /আগের\s*বার/,
  /पिछले\s*(हफ्ते|सप्ताह|बार|ऑर्डर)\s*(के\s*)?जैसा/,
  /पहले\s*जैसा/,
];

function isRepeatOrderMessage(normalized: string): boolean {
  return REPEAT_PATTERNS.some((re) => re.test(normalized));
}

function normalizeUnit(rawUnit: string): { unit: string; factor: number } {
  const u = rawUnit.trim().toLowerCase();
  if (/^(g|gm|gms|gram|grams|গ্রাম|ग्राम)$/.test(u)) {
    return { unit: 'kg', factor: 0.001 };
  }
  if (/^(kg|kgs|kilo|kilos|কেজি|কিলো|किलो|किग्रा)$/.test(u)) {
    return { unit: 'kg', factor: 1 };
  }
  if (/^(l|litre|litres|liter|liters|লিটার|লিঃ|लीटर)$/.test(u)) {
    return { unit: 'L', factor: 1 };
  }
  return { unit: 'pcs', factor: 1 };
}

function findProductMatch(fragment: string, products: Product[]): Product | null {
  const lower = fragment.trim().toLowerCase();
  if (!lower) return null;

  // Build candidate terms sorted longest-first so "mustard oil" wins over "oil"
  const candidates: Array<{ term: string; product: Product }> = [];
  for (const p of products) {
    candidates.push({ term: p.name.toLowerCase(), product: p });
    candidates.push({ term: p.bengaliName.toLowerCase(), product: p });
    candidates.push({ term: p.hindiName.toLowerCase(), product: p });
    for (const alias of p.aliases) {
      candidates.push({ term: alias.toLowerCase(), product: p });
    }
  }
  candidates.sort((a, b) => b.term.length - a.term.length);

  for (const c of candidates) {
    if (lower.includes(c.term)) {
      return c.product;
    }
  }
  return null;
}

function buildOrderItem(name: string, qty: number, unit: string, products: Product[]): OrderItem {
  const matched = findProductMatch(name, products);
  const resolvedName = matched ? matched.name : name.trim().toLowerCase();
  const resolvedUnit = matched ? matched.unit : unit;
  const unitPrice = matched ? matched.unitPrice : 50;
  const roundedQty = Math.round(qty * 100) / 100;
  return {
    name: resolvedName,
    qty: roundedQty,
    unit: resolvedUnit,
    unitPrice,
    lineTotal: Math.round(roundedQty * unitPrice * 100) / 100,
  };
}

function stripNoiseWords(text: string): string {
  return text
    .replace(/\b(give me|please|send|add|plus|extra|more|and|with|also|from my previous order|from previous order|from last order|the)\b/gi, ' ')
    .replace(/(দাও|দিন|পাঠাও|সাথে|আরও|এবং|আর|প্লাস|থেকে|অর্ডার|আগের)/g, ' ')
    .replace(/(दो|दीजिए|भेजो|और|भी|साथ|में|से|पिछले|ऑर्डर)/g, ' ')
    .replace(/[।.,;!?+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractItemsFromText(text: string, products: Product[]): OrderItem[] {
  const normalized = normalizeDigits(text);
  const unitPattern =
    '(kg|kgs|kilo|kilos|g|gm|gms|gram|grams|l|litre|litres|liter|liters|pcs|pc|piece|pieces|packet|packets|কেজি|কিলো|গ্রাম|লিটার|লিঃ|প্যাকেট|টা|টি|किलो|किग्रा|ग्राम|लीटर|पैकेट|पीस)';
  const regex = new RegExp(
    `(\\d+(?:\\.\\d+)?)\\s*${unitPattern}\\s+([^,\\n.;+]+?)(?=,|\\.|;|\\n|\\band\\b|\\bplus\\b|\\bwith\\b|\\+|\\bremove\\b|\\bwithout\\b|আরও|আর|এবং|বাদ|ছাড়া|और|हटा|निकाल|$)`,
    'gi',
  );

  const items: OrderItem[] = [];
  for (const match of normalized.matchAll(regex)) {
    const rawQty = Number(match[1]);
    if (!Number.isFinite(rawQty) || rawQty <= 0) continue;
    const { unit, factor } = normalizeUnit(match[2]);
    const qty = rawQty * factor;
    const rawFragment = stripNoiseWords(match[3]);
    if (!rawFragment) continue;

    // Ignore summary labels such as "estimated total" or "payment received"
    if (/^(estimated|total|payment|paid|outstanding|due|balance)\b/i.test(rawFragment)) {
      continue;
    }

    const matched = findProductMatch(rawFragment, products);
    const cleanedName = matched
      ? matched.name
      : rawFragment.replace(/\s+(estimated|total|payment|received|outstanding|due).*$/i, '').trim();

    if (!cleanedName) continue;
    items.push(buildOrderItem(cleanedName, qty, unit, products));
  }

  return items;
}

export function extractRemovedItems(text: string, products: Product[]): string[] {
  const normalized = normalizeDigits(text);
  const removed = new Set<string>();

  const removeClauses = [
    /(?:remove|without|skip|exclude|cancel|drop)\s+(?:the\s+)?([^,.;\n+]+?)(?=\s+(?:from|and|plus|,|\.|;|\n|$))/gi,
    /([^,.;\n।]+?)\s+(?:বাদ\s*দাও|বাদ\s*দিন|লাগবে\s*না|ছাড়া)/g,
    /([^,.;\n।]+?)\s+(?:हटा\s*दो|हटा\s*दीजिए|निकाल\s*दो|मत\s*भेजना)/g,
  ];

  for (const re of removeClauses) {
    for (const m of normalized.matchAll(re)) {
      const clause = stripNoiseWords(m[1] || '');
      if (!clause) continue;
      const matched = findProductMatch(clause, products);
      removed.add(matched ? matched.name : clause.toLowerCase());
    }
  }

  return [...removed];
}

/**
 * Extracts the latest confirmed order items from Geniffy briefing/memory prose.
 * Memories are processed in chronological/text order so the most recent order
 * snapshot wins if multiple past orders appear in the briefing.
 */
export function extractPreviousOrderFromMemory(
  memoryTexts: string[],
  products: Product[],
): OrderItem[] {
  const combined = memoryTexts.filter(Boolean).join('\n');
  if (!combined.trim()) return [];

  // Look line-by-line for order lines (preferring the most recent line with items)
  const lines = combined
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const orderLines = lines.filter((line) =>
    /order|ordered|confirmed|previous|purchased|bought|items/i.test(line),
  );
  const candidateLines = orderLines.length ? orderLines : lines;

  // Try newest-first (often briefing lists latest or oldest depending on section;
  // check lines with ISO timestamps or order IDs and pick the latest dated order line).
  let bestItems: OrderItem[] = [];
  let bestDate = '';

  for (const line of candidateLines) {
    if (/payment received|payment recorded|promised/i.test(line) && !/order/i.test(line)) {
      continue;
    }
    const parsed = extractItemsFromText(line, products);
    if (!parsed.length) continue;

    const dateMatch = line.match(/\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?)?/);
    const lineDate = dateMatch ? dateMatch[0] : '';

    if (!bestItems.length || (lineDate && lineDate >= bestDate)) {
      bestItems = parsed;
      bestDate = lineDate;
    }
  }

  if (bestItems.length) {
    const dedup = new Map<string, OrderItem>();
    for (const item of bestItems) {
      dedup.set(`${item.name}:${item.unit}`, item);
    }
    return [...dedup.values()];
  }

  return [];
}

export function buildOrderDraft(params: {
  message: string;
  products: Product[];
  memoryTexts: string[];
  fallbackOrderItems?: OrderItem[];
  geniffyConfigured: boolean;
}): ParsedOrderDraft {
  const { message, products, memoryTexts, fallbackOrderItems = [], geniffyConfigured } = params;
  const originalMessage = message.trim();
  const normalizedMessage = normalizeDigits(originalMessage);
  const detectedLanguage = detectLanguage(originalMessage);
  const referencesPreviousOrder = isRepeatOrderMessage(normalizedMessage) || /remove|without|বাদ|ছাড়া|हटा|निकाल/i.test(normalizedMessage);

  const warnings: string[] = [];
  let usedMemorySource: ParsedOrderDraft['usedMemorySource'] = 'none';
  let baseItems: OrderItem[] = [];

  if (referencesPreviousOrder) {
    const fromGeniffy = extractPreviousOrderFromMemory(memoryTexts, products);
    if (fromGeniffy.length) {
      baseItems = fromGeniffy.map((i) => ({ ...i }));
      usedMemorySource = 'geniffy';
    } else if (fallbackOrderItems.length) {
      baseItems = fallbackOrderItems.map((i) => ({ ...i }));
      usedMemorySource = 'ledger_fallback';
      warnings.push(
        geniffyConfigured
          ? 'No prior order memory was ready in Geniffy yet; loaded the previous confirmed ledger order as fallback.'
          : 'Geniffy is not configured; loaded the previous confirmed ledger order as fallback.',
      );
    } else {
      warnings.push('No previous confirmed order was found for this customer.');
    }
  }

  // Strip repeat/remove phrases before extracting added/new items so removed items aren't re-added.
  let additionSegment = normalizedMessage;
  for (const re of REPEAT_PATTERNS) {
    additionSegment = additionSegment.replace(re, ' ');
  }
  additionSegment = additionSegment
    .replace(/(?:remove|without|skip|exclude|cancel|drop)\s+(?:the\s+)?[^,.;\n+]+/gi, ' ')
    .replace(/[^,.;\n।]+?(?:বাদ\s*দাও|বাদ\s*দিন|লাগবে\s*না|ছাড়া)/g, ' ')
    .replace(/[^,.;\n।]+?(?:हटा\s*दो|हटा\s*दीजिए|निकाल\s*दो|मत\s*भेजना)/g, ' ');

  const addedItems = extractItemsFromText(additionSegment, products);
  const removedItems = extractRemovedItems(normalizedMessage, products);

  // Merge base + additions - removals
  const merged: OrderItem[] = baseItems.map((item) => ({ ...item }));

  for (const rm of removedItems) {
    for (let idx = merged.length - 1; idx >= 0; idx -= 1) {
      if (merged[idx].name.toLowerCase() === rm.toLowerCase()) {
        merged.splice(idx, 1);
      }
    }
  }

  for (const add of addedItems) {
    const existing = merged.find(
      (i) => i.name.toLowerCase() === add.name.toLowerCase() && i.unit === add.unit,
    );
    if (existing) {
      existing.qty = Math.round((existing.qty + add.qty) * 100) / 100;
      existing.lineTotal = Math.round(existing.qty * existing.unitPrice * 100) / 100;
    } else {
      merged.push(add);
    }
  }

  if (!merged.length) {
    warnings.push('Could not extract items automatically. Add or adjust items manually before confirming.');
  }

  if (detectedLanguage !== 'en') {
    warnings.push(
      `Translated from ${detectedLanguage === 'bn' ? 'Bengali (বাংলা)' : 'Hindi (हिन्दी)'} — please review quantities and items before confirming.`,
    );
  }

  const total = Math.round(merged.reduce((sum, i) => sum + i.lineTotal, 0) * 100) / 100;

  const translationNote =
    detectedLanguage === 'bn'
      ? 'Bengali message interpreted to structured items; original text preserved.'
      : detectedLanguage === 'hi'
        ? 'Hindi message interpreted to structured items; original text preserved.'
        : 'English message parsed into structured items.';

  return {
    originalMessage,
    normalizedMessage,
    detectedLanguage,
    referencesPreviousOrder,
    usedMemorySource,
    items: merged,
    removedItems,
    total,
    warnings,
    translationNote,
  };
}
