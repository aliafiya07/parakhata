import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  CreateCustomerInput,
  CreateOrderInput,
  CreatePromiseInput,
  CustomerProfileData,
  CustomerSummary,
  DailyBriefingData,
  DailySeriesPoint,
  DashboardData,
  DeliveryStatus,
  FrequentItem,
  KhataRepository,
  Order,
  OrderItem,
  OrderStatus,
  Payment,
  PaymentPromise,
  Product,
  PromiseStatus,
  RecordPaymentInput,
  ShopConfig,
  SupportedLanguage,
  UpdateCustomerInput,
} from './types';

const DEFAULT_SHOP_ID = process.env.PARAKHATA_SHOP_ID || 'shop_para_demo';
const DEFAULT_TODAY = '2026-12-15';

function getTodayIsoDate(): string {
  // For consistent demo date alignment with seeded data when running in Dec 2026,
  // or real local YYYY-MM-DD otherwise.
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export class SqliteKhataRepository implements KhataRepository {
  private db: DatabaseSync;
  private dbPath: string;

  constructor(dbPath?: string) {
    this.dbPath =
      dbPath ||
      process.env.PARAKHATA_DB_PATH ||
      path.join(process.cwd(), 'data', 'parakhata.db');

    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
    this.seedIfEmpty();
  }

  close() {
    this.db.close();
  }

  private initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS shops (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        location TEXT NOT NULL,
        default_language TEXT NOT NULL DEFAULT 'en',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        name TEXT NOT NULL,
        bengali_name TEXT NOT NULL,
        hindi_name TEXT NOT NULL,
        unit TEXT NOT NULL,
        unit_price REAL NOT NULL,
        aliases_json TEXT NOT NULL,
        FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS customers (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        address TEXT NOT NULL,
        preferred_language TEXT NOT NULL DEFAULT 'en',
        created_at TEXT NOT NULL,
        FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        customer_id TEXT NOT NULL,
        original_message TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'en',
        items_json TEXT NOT NULL,
        total REAL NOT NULL,
        status TEXT NOT NULL,
        delivery_status TEXT NOT NULL,
        delivery_address TEXT NOT NULL,
        due_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        confirmed_at TEXT,
        FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        customer_id TEXT NOT NULL,
        order_id TEXT,
        amount REAL NOT NULL,
        method TEXT NOT NULL DEFAULT 'cash',
        idempotency_key TEXT,
        note TEXT NOT NULL DEFAULT '',
        is_correction INTEGER NOT NULL DEFAULT 0,
        corrects_payment_id TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_idempotency
        ON payments(shop_id, idempotency_key)
        WHERE idempotency_key IS NOT NULL;

      CREATE TABLE IF NOT EXISTS payment_promises (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        customer_id TEXT NOT NULL,
        amount REAL NOT NULL,
        promised_date TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        reminder_draft TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_customers_shop ON customers(shop_id);
      CREATE INDEX IF NOT EXISTS idx_orders_shop_customer ON orders(shop_id, customer_id);
      CREATE INDEX IF NOT EXISTS idx_payments_shop_customer ON payments(shop_id, customer_id);
      CREATE INDEX IF NOT EXISTS idx_promises_shop_customer ON payment_promises(shop_id, customer_id);
    `);
  }

  private ensureShop(shopId: string): ShopConfig {
    const existing = this.db
      .prepare('SELECT id, name, location, default_language, created_at FROM shops WHERE id = ?')
      .get(shopId) as Record<string, unknown> | undefined;

    if (existing) {
      return {
        id: String(existing.id),
        name: String(existing.name),
        location: String(existing.location),
        defaultLanguage: (existing.default_language as SupportedLanguage) || 'en',
        createdAt: String(existing.created_at),
      };
    }

    const now = new Date().toISOString();
    this.db
      .prepare('INSERT INTO shops (id, name, location, default_language, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(shopId, 'ParaKhata Neighbourhood Store', 'Salt Lake, Kolkata', 'en', now);

    return {
      id: shopId,
      name: 'ParaKhata Neighbourhood Store',
      location: 'Salt Lake, Kolkata',
      defaultLanguage: 'en',
      createdAt: now,
    };
  }

  private seedProducts(shopId: string) {
    const countRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM products WHERE shop_id = ?')
      .get(shopId) as { cnt: number };
    if (countRow.cnt > 0) return;

    const catalog: Array<Omit<Product, 'shopId'>> = [
      { id: 'prod-atta', name: 'atta', bengaliName: 'আটা', hindiName: 'आटा', unit: 'kg', unitPrice: 50, aliases: ['wheat flour', 'flour', 'aata'] },
      { id: 'prod-rice', name: 'rice', bengaliName: 'চাল', hindiName: 'चावल', unit: 'kg', unitPrice: 62, aliases: ['chal', 'chawal', 'basmati', 'miniket'] },
      { id: 'prod-mustard-oil', name: 'mustard oil', bengaliName: 'সরিষার তেল', hindiName: 'सरसों का तेल', unit: 'L', unitPrice: 160, aliases: ['oil', 'tel', 'shorsher tel', 'sarso oil', 'sorishar tel'] },
      { id: 'prod-sugar', name: 'sugar', bengaliName: 'চিনি', hindiName: 'चीनी', unit: 'kg', unitPrice: 48, aliases: ['chini'] },
      { id: 'prod-dal', name: 'dal', bengaliName: 'ডাল', hindiName: 'दाल', unit: 'kg', unitPrice: 115, aliases: ['masoor dal', 'moong dal', 'lentils'] },
      { id: 'prod-potato', name: 'potato', bengaliName: 'আলু', hindiName: 'आलू', unit: 'kg', unitPrice: 30, aliases: ['alu', 'aloo'] },
      { id: 'prod-onion', name: 'onion', bengaliName: 'পেঁয়াজ', hindiName: 'प्याज', unit: 'kg', unitPrice: 40, aliases: ['peyaj', 'pyaj', 'peyaz'] },
      { id: 'prod-milk', name: 'milk', bengaliName: 'দুধ', hindiName: 'दूध', unit: 'L', unitPrice: 58, aliases: ['dudh', 'doodh'] },
      { id: 'prod-tea', name: 'tea', bengaliName: 'চা', hindiName: 'चाय', unit: 'pcs', unitPrice: 120, aliases: ['tea packet', 'cha', 'chai'] },
      { id: 'prod-salt', name: 'salt', bengaliName: 'নুন', hindiName: 'नमक', unit: 'kg', unitPrice: 24, aliases: ['nun', 'namak'] },
    ];

    const stmt = this.db.prepare(
      'INSERT INTO products (id, shop_id, name, bengali_name, hindi_name, unit, unit_price, aliases_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    );
    for (const p of catalog) {
      stmt.run(p.id, shopId, p.name, p.bengaliName, p.hindiName, p.unit, p.unitPrice, JSON.stringify(p.aliases));
    }
  }

  private seedIfEmpty(shopId = DEFAULT_SHOP_ID) {
    this.ensureShop(shopId);
    this.seedProducts(shopId);

    const existingCustomers = this.db
      .prepare('SELECT COUNT(*) as cnt FROM customers WHERE shop_id = ?')
      .get(shopId) as { cnt: number };
    if (existingCustomers.cnt > 0) return;

    const today = getTodayIsoDate() || DEFAULT_TODAY;

    const insertCustomer = this.db.prepare(
      'INSERT INTO customers (id, shop_id, name, phone, address, preferred_language, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );
    insertCustomer.run('c-rina', shopId, 'Rina Das', 'TEST-9000000001', '14B Lake Town Block A, Kolkata', 'bn', '2026-12-01T09:00:00.000Z');
    insertCustomer.run('c-suman', shopId, 'Suman Ghosh', 'TEST-9000000002', '22 Shyambazar Street, Kolkata', 'en', '2026-12-02T10:30:00.000Z');
    insertCustomer.run('c-meera', shopId, 'Meera Paul', 'TEST-9000000003', '8B Salt Lake Sector II, Kolkata', 'bn', '2026-12-04T11:15:00.000Z');

    const insertOrder = this.db.prepare(
      'INSERT INTO orders (id, shop_id, customer_id, original_message, language, items_json, total, status, delivery_status, delivery_address, due_date, created_at, confirmed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    );

    const rinaItems: OrderItem[] = [
      { name: 'atta', qty: 5, unit: 'kg', unitPrice: 50, lineTotal: 250 },
      { name: 'mustard oil', qty: 1, unit: 'L', unitPrice: 160, lineTotal: 160 },
      { name: 'dal', qty: 2, unit: 'kg', unitPrice: 115, lineTotal: 230 },
      { name: 'potato', qty: 2, unit: 'kg', unitPrice: 30, lineTotal: 60 },
    ];
    insertOrder.run(
      'ord-1001',
      shopId,
      'c-rina',
      '5 kg atta, 1 L mustard oil, 2 kg dal, 2 kg potato',
      'en',
      JSON.stringify(rinaItems),
      700,
      'confirmed',
      'delivered',
      '14B Lake Town Block A, Kolkata',
      '2026-12-12',
      '2026-12-12T10:00:00.000Z',
      '2026-12-12T10:00:00.000Z',
    );

    const sumanItems: OrderItem[] = [
      { name: 'rice', qty: 10, unit: 'kg', unitPrice: 62, lineTotal: 620 },
    ];
    insertOrder.run(
      'ord-1002',
      shopId,
      'c-suman',
      '10 kg rice',
      'en',
      JSON.stringify(sumanItems),
      620,
      'completed',
      'delivered',
      '22 Shyambazar Street, Kolkata',
      today,
      `${today}T08:30:00.000Z`,
      `${today}T08:30:00.000Z`,
    );

    const meeraItems: OrderItem[] = [
      { name: 'atta', qty: 2, unit: 'kg', unitPrice: 50, lineTotal: 100 },
      { name: 'mustard oil', qty: 1, unit: 'L', unitPrice: 160, lineTotal: 160 },
      { name: 'sugar', qty: 1, unit: 'kg', unitPrice: 48, lineTotal: 48 },
    ];
    insertOrder.run(
      'ord-1003',
      shopId,
      'c-meera',
      '২ কেজি আটা, ১ লিটার সরিষার তেল, ১ কেজি চিনি',
      'bn',
      JSON.stringify(meeraItems),
      308,
      'confirmed',
      'scheduled',
      '8B Salt Lake Sector II, Kolkata',
      today,
      `${today}T09:15:00.000Z`,
      `${today}T09:15:00.000Z`,
    );

    const insertPayment = this.db.prepare(
      'INSERT INTO payments (id, shop_id, customer_id, order_id, amount, method, idempotency_key, note, is_correction, corrects_payment_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    );
    insertPayment.run('pay-1', shopId, 'c-rina', 'ord-1001', 250, 'cash', 'seed-pay-1', 'Partial payment for ord-1001', 0, null, '2026-12-12T10:05:00.000Z');
    insertPayment.run('pay-2', shopId, 'c-suman', 'ord-1002', 620, 'upi', 'seed-pay-2', 'Full UPI settlement for ord-1002', 0, null, `${today}T08:35:00.000Z`);

    const insertPromise = this.db.prepare(
      'INSERT INTO payment_promises (id, shop_id, customer_id, amount, promised_date, status, reminder_draft, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    );
    insertPromise.run(
      'prom-1',
      shopId,
      'c-rina',
      450,
      '2026-12-18',
      'pending',
      'Namaskar Rina Das, gentle reminder from ParaKhata: Rs. 450 balance is promised for 18 Dec 2026. Thank you!',
      'Promised balance clearance on Friday',
      '2026-12-12T10:06:00.000Z',
      '2026-12-12T10:06:00.000Z',
    );
    insertPromise.run(
      'prom-2',
      shopId,
      'c-meera',
      308,
      today,
      'pending',
      `Namaskar Meera Paul, gentle reminder from ParaKhata: Rs. 308 for today's grocery delivery is due on ${today}. Thank you!`,
      'Collect on delivery',
      `${today}T09:16:00.000Z`,
      `${today}T09:16:00.000Z`,
    );
  }

  resetDemoData(shopId = DEFAULT_SHOP_ID) {
    this.db.exec('BEGIN');
    try {
      this.db.prepare('DELETE FROM payment_promises WHERE shop_id = ?').run(shopId);
      this.db.prepare('DELETE FROM payments WHERE shop_id = ?').run(shopId);
      this.db.prepare('DELETE FROM orders WHERE shop_id = ?').run(shopId);
      this.db.prepare('DELETE FROM customers WHERE shop_id = ?').run(shopId);
      this.db.prepare('DELETE FROM products WHERE shop_id = ?').run(shopId);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
    this.seedIfEmpty(shopId);
  }

  getShop(shopId = DEFAULT_SHOP_ID): ShopConfig {
    return this.ensureShop(shopId);
  }

  updateShop(
    input: Partial<Pick<ShopConfig, 'name' | 'location' | 'defaultLanguage'>>,
    shopId = DEFAULT_SHOP_ID,
  ): ShopConfig {
    const current = this.ensureShop(shopId);
    const nextName = input.name?.trim() || current.name;
    const nextLocation = input.location?.trim() || current.location;
    const nextLang = input.defaultLanguage || current.defaultLanguage;

    this.db
      .prepare('UPDATE shops SET name = ?, location = ?, default_language = ? WHERE id = ?')
      .run(nextName, nextLocation, nextLang, shopId);

    return {
      ...current,
      name: nextName,
      location: nextLocation,
      defaultLanguage: nextLang,
    };
  }

  listProducts(shopId = DEFAULT_SHOP_ID): Product[] {
    this.seedProducts(shopId);
    const rows = this.db
      .prepare('SELECT id, shop_id, name, bengali_name, hindi_name, unit, unit_price, aliases_json FROM products WHERE shop_id = ? ORDER BY name ASC')
      .all(shopId) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      shopId: String(r.shop_id),
      name: String(r.name),
      bengaliName: String(r.bengali_name),
      hindiName: String(r.hindi_name),
      unit: String(r.unit),
      unitPrice: Number(r.unit_price),
      aliases: JSON.parse(String(r.aliases_json || '[]')) as string[],
    }));
  }

  private mapCustomerSummary(row: Record<string, unknown>): CustomerSummary {
    const totalPurchases = Number(row.total_purchases || 0);
    const totalPayments = Number(row.total_payments || 0);
    return {
      id: String(row.id),
      shopId: String(row.shop_id),
      name: String(row.name),
      phone: String(row.phone),
      address: String(row.address),
      preferredLanguage: (row.preferred_language as SupportedLanguage) || 'en',
      createdAt: String(row.created_at),
      totalPurchases,
      totalPayments,
      outstanding: Math.max(0, Number((totalPurchases - totalPayments).toFixed(2))),
      lastOrderDate: row.last_order_date ? String(row.last_order_date) : null,
      orderCount: Number(row.order_count || 0),
    };
  }

  listCustomers(shopId = DEFAULT_SHOP_ID): CustomerSummary[] {
    const rows = this.db
      .prepare(`
        SELECT
          c.id,
          c.shop_id,
          c.name,
          c.phone,
          c.address,
          c.preferred_language,
          c.created_at,
          COALESCE((
            SELECT SUM(o.total) FROM orders o
            WHERE o.customer_id = c.id AND o.shop_id = c.shop_id AND o.status IN ('confirmed', 'completed')
          ), 0) AS total_purchases,
          COALESCE((
            SELECT SUM(p.amount) FROM payments p
            WHERE p.customer_id = c.id AND p.shop_id = c.shop_id
          ), 0) AS total_payments,
          (
            SELECT MAX(o.created_at) FROM orders o
            WHERE o.customer_id = c.id AND o.shop_id = c.shop_id AND o.status != 'cancelled'
          ) AS last_order_date,
          COALESCE((
            SELECT COUNT(*) FROM orders o
            WHERE o.customer_id = c.id AND o.shop_id = c.shop_id AND o.status != 'cancelled'
          ), 0) AS order_count
        FROM customers c
        WHERE c.shop_id = ?
        ORDER BY c.name COLLATE NOCASE ASC
      `)
      .all(shopId) as Array<Record<string, unknown>>;

    return rows.map((r) => this.mapCustomerSummary(r));
  }

  getCustomer(customerId: string, shopId = DEFAULT_SHOP_ID): CustomerSummary | null {
    const row = this.db
      .prepare(`
        SELECT
          c.id,
          c.shop_id,
          c.name,
          c.phone,
          c.address,
          c.preferred_language,
          c.created_at,
          COALESCE((
            SELECT SUM(o.total) FROM orders o
            WHERE o.customer_id = c.id AND o.shop_id = c.shop_id AND o.status IN ('confirmed', 'completed')
          ), 0) AS total_purchases,
          COALESCE((
            SELECT SUM(p.amount) FROM payments p
            WHERE p.customer_id = c.id AND p.shop_id = c.shop_id
          ), 0) AS total_payments,
          (
            SELECT MAX(o.created_at) FROM orders o
            WHERE o.customer_id = c.id AND o.shop_id = c.shop_id AND o.status != 'cancelled'
          ) AS last_order_date,
          COALESCE((
            SELECT COUNT(*) FROM orders o
            WHERE o.customer_id = c.id AND o.shop_id = c.shop_id AND o.status != 'cancelled'
          ), 0) AS order_count
        FROM customers c
        WHERE c.id = ? AND c.shop_id = ?
      `)
      .get(customerId, shopId) as Record<string, unknown> | undefined;

    return row ? this.mapCustomerSummary(row) : null;
  }

  createCustomer(input: CreateCustomerInput, shopId = DEFAULT_SHOP_ID): CustomerSummary {
    this.ensureShop(shopId);
    const slug = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 18);
    const id = input.id || `c-${slug || 'cust'}-${Date.now().toString(36)}`;
    const now = new Date().toISOString();

    this.db
      .prepare('INSERT INTO customers (id, shop_id, name, phone, address, preferred_language, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(
        id,
        shopId,
        input.name.trim(),
        input.phone.trim(),
        input.address.trim(),
        input.preferredLanguage || 'en',
        now,
      );

    return this.getCustomer(id, shopId)!;
  }

  updateCustomer(customerId: string, input: UpdateCustomerInput, shopId = DEFAULT_SHOP_ID): CustomerSummary | null {
    const existing = this.getCustomer(customerId, shopId);
    if (!existing) return null;

    this.db
      .prepare('UPDATE customers SET name = ?, phone = ?, address = ?, preferred_language = ? WHERE id = ? AND shop_id = ?')
      .run(
        input.name?.trim() || existing.name,
        input.phone?.trim() || existing.phone,
        input.address?.trim() || existing.address,
        input.preferredLanguage || existing.preferredLanguage,
        customerId,
        shopId,
      );

    return this.getCustomer(customerId, shopId);
  }

  deleteCustomer(customerId: string, shopId = DEFAULT_SHOP_ID): boolean {
    const res = this.db
      .prepare('DELETE FROM customers WHERE id = ? AND shop_id = ?')
      .run(customerId, shopId);
    return Number(res.changes) > 0;
  }

  private mapOrder(row: Record<string, unknown>): Order {
    return {
      id: String(row.id),
      shopId: String(row.shop_id),
      customerId: String(row.customer_id),
      customerName: row.customer_name ? String(row.customer_name) : undefined,
      originalMessage: String(row.original_message),
      language: (row.language as SupportedLanguage) || 'en',
      items: JSON.parse(String(row.items_json || '[]')) as OrderItem[],
      total: Number(row.total),
      status: row.status as OrderStatus,
      deliveryStatus: row.delivery_status as DeliveryStatus,
      deliveryAddress: String(row.delivery_address),
      dueDate: String(row.due_date),
      createdAt: String(row.created_at),
      confirmedAt: row.confirmed_at ? String(row.confirmed_at) : null,
    };
  }

  listOrders(filters?: { customerId?: string; status?: OrderStatus; shopId?: string }): Order[] {
    const shopId = filters?.shopId || DEFAULT_SHOP_ID;
    const clauses = ['o.shop_id = ?'];
    const params: Array<string> = [shopId];

    if (filters?.customerId) {
      clauses.push('o.customer_id = ?');
      params.push(filters.customerId);
    }
    if (filters?.status) {
      clauses.push('o.status = ?');
      params.push(filters.status);
    }

    const rows = this.db
      .prepare(`
        SELECT o.*, c.name AS customer_name
        FROM orders o
        LEFT JOIN customers c ON c.id = o.customer_id
        WHERE ${clauses.join(' AND ')}
        ORDER BY o.created_at DESC
      `)
      .all(...params) as Array<Record<string, unknown>>;

    return rows.map((r) => this.mapOrder(r));
  }

  getOrder(orderId: string, shopId = DEFAULT_SHOP_ID): Order | null {
    const row = this.db
      .prepare(`
        SELECT o.*, c.name AS customer_name
        FROM orders o
        LEFT JOIN customers c ON c.id = o.customer_id
        WHERE o.id = ? AND o.shop_id = ?
      `)
      .get(orderId, shopId) as Record<string, unknown> | undefined;
    return row ? this.mapOrder(row) : null;
  }

  getLatestConfirmedOrder(customerId: string, shopId = DEFAULT_SHOP_ID): Order | null {
    const row = this.db
      .prepare(`
        SELECT o.*, c.name AS customer_name
        FROM orders o
        LEFT JOIN customers c ON c.id = o.customer_id
        WHERE o.shop_id = ? AND o.customer_id = ? AND o.status IN ('confirmed', 'completed')
        ORDER BY o.created_at DESC
        LIMIT 1
      `)
      .get(shopId, customerId) as Record<string, unknown> | undefined;
    return row ? this.mapOrder(row) : null;
  }

  createOrder(input: CreateOrderInput, shopId = DEFAULT_SHOP_ID): Order {
    const customer = this.getCustomer(input.customerId, shopId);
    if (!customer) throw new Error(`Customer not found: ${input.customerId}`);

    const id = input.id || `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const now = input.createdAt || new Date().toISOString();
    const dueDate = input.dueDate || getTodayIsoDate();
    const confirmedAt =
      input.confirmedAt !== undefined
        ? input.confirmedAt
        : input.status === 'confirmed' || input.status === 'completed'
          ? now
          : null;

    this.db
      .prepare(`
        INSERT INTO orders (
          id, shop_id, customer_id, original_message, language, items_json,
          total, status, delivery_status, delivery_address, due_date, created_at, confirmed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        shopId,
        input.customerId,
        input.originalMessage,
        input.language,
        JSON.stringify(input.items),
        input.total,
        input.status,
        input.deliveryStatus || 'scheduled',
        input.deliveryAddress || customer.address,
        dueDate,
        now,
        confirmedAt,
      );

    return this.getOrder(id, shopId)!;
  }

  updateOrderStatus(
    orderId: string,
    updates: { status?: OrderStatus; deliveryStatus?: DeliveryStatus },
    shopId = DEFAULT_SHOP_ID,
  ): Order | null {
    const existing = this.getOrder(orderId, shopId);
    if (!existing) return null;

    const nextStatus = updates.status || existing.status;
    let nextDelivery = updates.deliveryStatus || existing.deliveryStatus;
    if (nextStatus === 'completed' && !updates.deliveryStatus) {
      nextDelivery = 'delivered';
    }
    const nextConfirmedAt =
      existing.confirmedAt ||
      (nextStatus === 'confirmed' || nextStatus === 'completed' ? new Date().toISOString() : null);

    this.db
      .prepare('UPDATE orders SET status = ?, delivery_status = ?, confirmed_at = ? WHERE id = ? AND shop_id = ?')
      .run(nextStatus, nextDelivery, nextConfirmedAt, orderId, shopId);

    return this.getOrder(orderId, shopId);
  }

  private mapPayment(row: Record<string, unknown>): Payment {
    return {
      id: String(row.id),
      shopId: String(row.shop_id),
      customerId: String(row.customer_id),
      customerName: row.customer_name ? String(row.customer_name) : undefined,
      orderId: row.order_id ? String(row.order_id) : null,
      amount: Number(row.amount),
      method: (row.method as Payment['method']) || 'cash',
      idempotencyKey: row.idempotency_key ? String(row.idempotency_key) : null,
      note: String(row.note || ''),
      isCorrection: Boolean(row.is_correction),
      correctsPaymentId: row.corrects_payment_id ? String(row.corrects_payment_id) : null,
      createdAt: String(row.created_at),
    };
  }

  listPayments(filters?: { customerId?: string; shopId?: string }): Payment[] {
    const shopId = filters?.shopId || DEFAULT_SHOP_ID;
    const clauses = ['p.shop_id = ?'];
    const params: Array<string> = [shopId];

    if (filters?.customerId) {
      clauses.push('p.customer_id = ?');
      params.push(filters.customerId);
    }

    const rows = this.db
      .prepare(`
        SELECT p.*, c.name AS customer_name
        FROM payments p
        LEFT JOIN customers c ON c.id = p.customer_id
        WHERE ${clauses.join(' AND ')}
        ORDER BY p.created_at DESC
      `)
      .all(...params) as Array<Record<string, unknown>>;

    return rows.map((r) => this.mapPayment(r));
  }

  recordPayment(
    input: RecordPaymentInput,
    shopId = DEFAULT_SHOP_ID,
  ): { payment: Payment; duplicate: boolean; outstanding: number } {
    const customer = this.getCustomer(input.customerId, shopId);
    if (!customer) throw new Error(`Customer not found: ${input.customerId}`);

    if (input.idempotencyKey) {
      const existing = this.db
        .prepare(`
          SELECT p.*, c.name AS customer_name
          FROM payments p
          LEFT JOIN customers c ON c.id = p.customer_id
          WHERE p.shop_id = ? AND p.idempotency_key = ?
        `)
        .get(shopId, input.idempotencyKey) as Record<string, unknown> | undefined;

      if (existing) {
        return {
          payment: this.mapPayment(existing),
          duplicate: true,
          outstanding: this.getCustomerBalance(input.customerId, shopId),
        };
      }
    }

    const id = `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const now = input.createdAt || new Date().toISOString();

    this.db.exec('BEGIN');
    try {
      this.db
        .prepare(`
          INSERT INTO payments (
            id, shop_id, customer_id, order_id, amount, method,
            idempotency_key, note, is_correction, corrects_payment_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          id,
          shopId,
          input.customerId,
          input.orderId || null,
          input.amount,
          input.method || (input.isCorrection ? 'adjustment' : 'cash'),
          input.idempotencyKey || null,
          input.note || (input.isCorrection ? 'Payment correction' : 'Payment recorded'),
          input.isCorrection ? 1 : 0,
          input.correctsPaymentId || null,
          now,
        );

      const remainingOutstanding = this.getCustomerBalance(input.customerId, shopId);
      if (remainingOutstanding <= 0) {
        this.db
          .prepare(`
            UPDATE payment_promises
            SET status = 'collected', updated_at = ?
            WHERE shop_id = ? AND customer_id = ? AND status IN ('pending', 'overdue')
          `)
          .run(now, shopId, input.customerId);
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    const row = this.db
      .prepare(`
        SELECT p.*, c.name AS customer_name
        FROM payments p
        LEFT JOIN customers c ON c.id = p.customer_id
        WHERE p.id = ?
      `)
      .get(id) as Record<string, unknown>;

    return {
      payment: this.mapPayment(row),
      duplicate: false,
      outstanding: this.getCustomerBalance(input.customerId, shopId),
    };
  }

  private mapPromise(row: Record<string, unknown>, referenceDate: string): PaymentPromise {
    const rawStatus = row.status as PromiseStatus;
    const promisedDate = String(row.promised_date);
    const derivedStatus: PromiseStatus =
      rawStatus === 'pending' && promisedDate < referenceDate ? 'overdue' : rawStatus;

    return {
      id: String(row.id),
      shopId: String(row.shop_id),
      customerId: String(row.customer_id),
      customerName: row.customer_name ? String(row.customer_name) : undefined,
      customerOutstanding:
        row.customer_outstanding !== undefined ? Number(row.customer_outstanding) : undefined,
      amount: Number(row.amount),
      promisedDate,
      status: derivedStatus,
      reminderDraft: String(row.reminder_draft || ''),
      note: String(row.note || ''),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  listPromises(filters?: { customerId?: string; shopId?: string; referenceDate?: string }): PaymentPromise[] {
    const shopId = filters?.shopId || DEFAULT_SHOP_ID;
    const refDate = filters?.referenceDate || getTodayIsoDate();
    const clauses = ['pr.shop_id = ?'];
    const params: Array<string> = [shopId];

    if (filters?.customerId) {
      clauses.push('pr.customer_id = ?');
      params.push(filters.customerId);
    }

    const rows = this.db
      .prepare(`
        SELECT
          pr.*,
          c.name AS customer_name,
          MAX(0, (
            COALESCE((SELECT SUM(o.total) FROM orders o WHERE o.customer_id = pr.customer_id AND o.shop_id = pr.shop_id AND o.status IN ('confirmed', 'completed')), 0) -
            COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.customer_id = pr.customer_id AND p.shop_id = pr.shop_id), 0)
          )) AS customer_outstanding
        FROM payment_promises pr
        LEFT JOIN customers c ON c.id = pr.customer_id
        WHERE ${clauses.join(' AND ')}
        ORDER BY pr.promised_date ASC, pr.created_at DESC
      `)
      .all(...params) as Array<Record<string, unknown>>;

    return rows.map((r) => this.mapPromise(r, refDate));
  }

  createPromise(input: CreatePromiseInput, shopId = DEFAULT_SHOP_ID): PaymentPromise {
    const customer = this.getCustomer(input.customerId, shopId);
    if (!customer) throw new Error(`Customer not found: ${input.customerId}`);

    const id = `prom-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const now = new Date().toISOString();
    const reminderDraft =
      input.reminderDraft?.trim() ||
      `Namaskar ${customer.name}, gentle reminder from ParaKhata: Rs. ${input.amount} is promised for ${input.promisedDate}. Thank you!`;

    this.db
      .prepare(`
        INSERT INTO payment_promises (
          id, shop_id, customer_id, amount, promised_date, status, reminder_draft, note, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)
      `)
      .run(id, shopId, input.customerId, input.amount, input.promisedDate, reminderDraft, input.note || '', now, now);

    return this.listPromises({ customerId: input.customerId, shopId }).find((p) => p.id === id)!;
  }

  updatePromise(
    promiseId: string,
    updates: { status?: PromiseStatus; promisedDate?: string; amount?: number; reminderDraft?: string; note?: string },
    shopId = DEFAULT_SHOP_ID,
  ): PaymentPromise | null {
    const existing = this.db
      .prepare('SELECT * FROM payment_promises WHERE id = ? AND shop_id = ?')
      .get(promiseId, shopId) as Record<string, unknown> | undefined;
    if (!existing) return null;

    const now = new Date().toISOString();
    this.db
      .prepare(`
        UPDATE payment_promises
        SET status = ?, promised_date = ?, amount = ?, reminder_draft = ?, note = ?, updated_at = ?
        WHERE id = ? AND shop_id = ?
      `)
      .run(
        updates.status || String(existing.status),
        updates.promisedDate || String(existing.promised_date),
        updates.amount !== undefined ? updates.amount : Number(existing.amount),
        updates.reminderDraft !== undefined ? updates.reminderDraft : String(existing.reminder_draft),
        updates.note !== undefined ? updates.note : String(existing.note),
        now,
        promiseId,
        shopId,
      );

    return this.listPromises({ shopId }).find((p) => p.id === promiseId) || null;
  }

  getCustomerBalance(customerId: string, shopId = DEFAULT_SHOP_ID): number {
    const row = this.db
      .prepare(`
        SELECT
          COALESCE((SELECT SUM(total) FROM orders WHERE shop_id = ? AND customer_id = ? AND status IN ('confirmed', 'completed')), 0) AS purchases,
          COALESCE((SELECT SUM(amount) FROM payments WHERE shop_id = ? AND customer_id = ?), 0) AS payments
      `)
      .get(shopId, customerId, shopId, customerId) as { purchases: number; payments: number };

    return Math.max(0, Number((row.purchases - row.payments).toFixed(2)));
  }

  getCustomerProfile(customerId: string, shopId = DEFAULT_SHOP_ID): CustomerProfileData | null {
    const customer = this.getCustomer(customerId, shopId);
    if (!customer) return null;

    const orders = this.listOrders({ customerId, shopId });
    const payments = this.listPayments({ customerId, shopId });
    const promises = this.listPromises({ customerId, shopId });

    const freqMap = new Map<string, FrequentItem>();
    for (const order of orders) {
      if (order.status === 'cancelled' || order.status === 'pending') continue;
      for (const item of order.items) {
        const key = `${item.name}:${item.unit}`;
        const existing = freqMap.get(key);
        if (existing) {
          existing.orderCount += 1;
          existing.totalQty = Number((existing.totalQty + item.qty).toFixed(2));
        } else {
          freqMap.set(key, {
            name: item.name,
            unit: item.unit,
            orderCount: 1,
            totalQty: item.qty,
          });
        }
      }
    }

    const frequentItems = [...freqMap.values()].sort(
      (a, b) => b.orderCount - a.orderCount || b.totalQty - a.totalQty,
    );

    return {
      customer,
      orders,
      payments,
      promises,
      frequentItems,
    };
  }

  getDashboardData(referenceDate?: string, shopId = DEFAULT_SHOP_ID): DashboardData {
    const shop = this.getShop(shopId);
    const today = referenceDate || getTodayIsoDate();
    const customers = this.listCustomers(shopId);
    const orders = this.listOrders({ shopId });
    const payments = this.listPayments({ shopId });
    const promises = this.listPromises({ shopId, referenceDate: today });

    const confirmedOrders = orders.filter((o) => o.status === 'confirmed' || o.status === 'completed');
    const totalSales = confirmedOrders.reduce((sum, o) => sum + o.total, 0);
    const totalOutstandingCredit = customers.reduce((sum, c) => sum + c.outstanding, 0);
    const todaysOrdersList = orders.filter((o) => (o.dueDate === today || o.createdAt.startsWith(today)) && o.status !== 'cancelled');
    const pendingDeliveriesList = orders.filter(
      (o) => (o.status === 'confirmed' || o.status === 'pending') && o.deliveryStatus !== 'delivered',
    );
    const paymentsCollected = payments.reduce((sum, p) => sum + p.amount, 0);
    const pendingCollections = promises
      .filter((p) => p.status === 'pending' || p.status === 'overdue')
      .reduce((sum, p) => sum + p.amount, 0);

    // Build 7-day series ending on `today`
    const chartSeries: DailySeriesPoint[] = [];
    const baseDate = new Date(`${today}T00:00:00Z`);
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(baseDate);
      d.setUTCDate(d.getUTCDate() - offset);
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' });
      const daySales = confirmedOrders
        .filter((o) => o.createdAt.slice(0, 10) === iso)
        .reduce((s, o) => s + o.total, 0);
      const dayCollections = payments
        .filter((p) => p.createdAt.slice(0, 10) === iso)
        .reduce((s, p) => s + p.amount, 0);
      chartSeries.push({ date: iso, label, sales: daySales, collections: dayCollections });
    }

    const recentTransactions = [
      ...orders.slice(0, 8).map((o) => ({
        id: o.id,
        kind: 'order' as const,
        customerId: o.customerId,
        customerName: o.customerName || o.customerId,
        description: o.items.map((i) => `${i.qty} ${i.unit} ${i.name}`).join(', '),
        amount: o.total,
        status: o.status,
        createdAt: o.createdAt,
      })),
      ...payments.slice(0, 8).map((p) => ({
        id: p.id,
        kind: 'payment' as const,
        customerId: p.customerId,
        customerName: p.customerName || p.customerId,
        description: p.note || `Payment (${p.method.toUpperCase()})`,
        amount: p.amount,
        status: p.isCorrection ? 'correction' : 'paid',
        createdAt: p.createdAt,
      })),
    ]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 10);

    const todaysDeliveries = orders.filter(
      (o) => o.status !== 'cancelled' && (o.dueDate === today || o.deliveryStatus !== 'delivered'),
    );
    const todaysCollections = promises.filter(
      (p) => p.status === 'pending' || p.status === 'overdue',
    );

    const customerActivity = [
      ...orders.slice(0, 5).map((o) => ({
        customerId: o.customerId,
        customerName: o.customerName || o.customerId,
        type: 'order' as const,
        summary: `${o.status === 'pending' ? 'Drafted' : 'Ordered'} ${o.items.map((i) => `${i.qty}${i.unit} ${i.name}`).join(', ')}`,
        amount: o.total,
        timestamp: o.createdAt,
      })),
      ...payments.slice(0, 5).map((p) => ({
        customerId: p.customerId,
        customerName: p.customerName || p.customerId,
        type: 'payment' as const,
        summary: p.isCorrection ? 'Payment adjustment recorded' : `Paid via ${p.method.toUpperCase()}`,
        amount: p.amount,
        timestamp: p.createdAt,
      })),
      ...promises.slice(0, 3).map((pr) => ({
        customerId: pr.customerId,
        customerName: pr.customerName || pr.customerId,
        type: 'promise' as const,
        summary: `Promised payment for ${pr.promisedDate}`,
        amount: pr.amount,
        timestamp: pr.updatedAt,
      })),
    ]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 8);

    return {
      shop,
      referenceDate: today,
      kpis: {
        totalSales,
        totalOutstandingCredit,
        todaysOrders: todaysOrdersList.length,
        pendingDeliveries: pendingDeliveriesList.length,
        paymentsCollected,
        pendingCollections,
      },
      chartSeries,
      recentTransactions,
      todaysDeliveries,
      todaysCollections,
      customerActivity,
    };
  }

  getDailyBriefing(date?: string, shopId = DEFAULT_SHOP_ID): DailyBriefingData {
    const today = date || getTodayIsoDate();
    const orders = this.listOrders({ shopId });
    const payments = this.listPayments({ shopId });
    const promises = this.listPromises({ shopId, referenceDate: today });

    const deliveries = orders.filter(
      (o) => o.status !== 'cancelled' && (o.dueDate === today || o.deliveryStatus !== 'delivered'),
    );
    const collections = promises.filter(
      (p) => p.status === 'pending' || p.status === 'overdue' || p.promisedDate === today,
    );

    const ordersReceived = orders.filter(
      (o) => (o.dueDate === today || o.createdAt.startsWith(today)) && o.status !== 'cancelled',
    ).length;
    const ordersCompleted = orders.filter(
      (o) => (o.dueDate === today || o.createdAt.startsWith(today)) && (o.status === 'completed' || o.deliveryStatus === 'delivered'),
    ).length;
    const paymentsCollectedAmount = payments
      .filter((p) => p.createdAt.startsWith(today))
      .reduce((s, p) => s + p.amount, 0);
    const pendingCollectionsAmount = collections
      .filter((c) => c.status === 'pending' || c.status === 'overdue')
      .reduce((s, c) => s + c.amount, 0);
    const pendingDeliveriesCount = deliveries.filter((d) => d.deliveryStatus !== 'delivered').length;

    return {
      date: today,
      deliveries,
      collections,
      summary: {
        ordersReceived,
        ordersCompleted,
        paymentsCollectedAmount,
        pendingCollectionsAmount,
        pendingDeliveriesCount,
      },
    };
  }
}
