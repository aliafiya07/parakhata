export type SupportedLanguage = 'en' | 'bn' | 'hi';

export type OrderStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';
export type DeliveryStatus = 'scheduled' | 'out_for_delivery' | 'delivered';
export type PaymentMethod = 'cash' | 'upi' | 'card' | 'adjustment';
export type PromiseStatus = 'pending' | 'collected' | 'overdue' | 'cancelled';

export interface ShopConfig {
  id: string;
  name: string;
  location: string;
  defaultLanguage: SupportedLanguage;
  createdAt: string;
}

export interface Product {
  id: string;
  shopId: string;
  name: string;
  bengaliName: string;
  hindiName: string;
  unit: string;
  unitPrice: number;
  aliases: string[];
}

export interface OrderItem {
  name: string;
  qty: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
}

export interface Customer {
  id: string;
  shopId: string;
  name: string;
  phone: string;
  address: string;
  preferredLanguage: SupportedLanguage;
  createdAt: string;
}

export interface CustomerSummary extends Customer {
  totalPurchases: number;
  totalPayments: number;
  outstanding: number;
  lastOrderDate: string | null;
  orderCount: number;
}

export interface Order {
  id: string;
  shopId: string;
  customerId: string;
  customerName?: string;
  originalMessage: string;
  language: SupportedLanguage;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  deliveryStatus: DeliveryStatus;
  deliveryAddress: string;
  dueDate: string;
  createdAt: string;
  confirmedAt: string | null;
}

export interface Payment {
  id: string;
  shopId: string;
  customerId: string;
  customerName?: string;
  orderId: string | null;
  amount: number;
  method: PaymentMethod;
  idempotencyKey: string | null;
  note: string;
  isCorrection: boolean;
  correctsPaymentId: string | null;
  createdAt: string;
}

export interface PaymentPromise {
  id: string;
  shopId: string;
  customerId: string;
  customerName?: string;
  customerOutstanding?: number;
  amount: number;
  promisedDate: string;
  status: PromiseStatus;
  reminderDraft: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface FrequentItem {
  name: string;
  unit: string;
  orderCount: number;
  totalQty: number;
}

export interface CustomerProfileData {
  customer: CustomerSummary;
  orders: Order[];
  payments: Payment[];
  promises: PaymentPromise[];
  frequentItems: FrequentItem[];
}

export interface DashboardKPIs {
  totalSales: number;
  totalOutstandingCredit: number;
  todaysOrders: number;
  pendingDeliveries: number;
  paymentsCollected: number;
  pendingCollections: number;
}

export interface DailySeriesPoint {
  date: string;
  label: string;
  sales: number;
  collections: number;
}

export interface CustomerActivityItem {
  customerId: string;
  customerName: string;
  type: 'order' | 'payment' | 'promise';
  summary: string;
  amount: number;
  timestamp: string;
}

export interface DashboardData {
  shop: ShopConfig;
  referenceDate: string;
  kpis: DashboardKPIs;
  chartSeries: DailySeriesPoint[];
  recentTransactions: Array<{
    id: string;
    kind: 'order' | 'payment';
    customerId: string;
    customerName: string;
    description: string;
    amount: number;
    status: string;
    createdAt: string;
  }>;
  todaysDeliveries: Order[];
  todaysCollections: PaymentPromise[];
  customerActivity: CustomerActivityItem[];
}

export interface DailyBriefingData {
  date: string;
  deliveries: Order[];
  collections: PaymentPromise[];
  summary: {
    ordersReceived: number;
    ordersCompleted: number;
    paymentsCollectedAmount: number;
    pendingCollectionsAmount: number;
    pendingDeliveriesCount: number;
  };
}

export interface CreateCustomerInput {
  id?: string;
  name: string;
  phone: string;
  address: string;
  preferredLanguage?: SupportedLanguage;
}

export interface UpdateCustomerInput {
  name?: string;
  phone?: string;
  address?: string;
  preferredLanguage?: SupportedLanguage;
}

export interface CreateOrderInput {
  id?: string;
  customerId: string;
  originalMessage: string;
  language: SupportedLanguage;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  deliveryStatus?: DeliveryStatus;
  deliveryAddress?: string;
  dueDate?: string;
  createdAt?: string;
  confirmedAt?: string | null;
}

export interface RecordPaymentInput {
  customerId: string;
  orderId?: string | null;
  amount: number;
  method?: PaymentMethod;
  idempotencyKey?: string | null;
  note?: string;
  isCorrection?: boolean;
  correctsPaymentId?: string | null;
  createdAt?: string;
}

export interface CreatePromiseInput {
  customerId: string;
  amount: number;
  promisedDate: string;
  reminderDraft?: string;
  note?: string;
}

/**
 * Storage contract so SQLite can be swapped for PostgreSQL without
 * changing API handlers, Geniffy memory logic, or UI components.
 */
export interface KhataRepository {
  getShop(shopId?: string): ShopConfig;
  updateShop(input: Partial<Pick<ShopConfig, 'name' | 'location' | 'defaultLanguage'>>, shopId?: string): ShopConfig;

  listProducts(shopId?: string): Product[];

  listCustomers(shopId?: string): CustomerSummary[];
  getCustomer(customerId: string, shopId?: string): CustomerSummary | null;
  getCustomerProfile(customerId: string, shopId?: string): CustomerProfileData | null;
  createCustomer(input: CreateCustomerInput, shopId?: string): CustomerSummary;
  updateCustomer(customerId: string, input: UpdateCustomerInput, shopId?: string): CustomerSummary | null;
  deleteCustomer(customerId: string, shopId?: string): boolean;

  listOrders(filters?: { customerId?: string; status?: OrderStatus; shopId?: string }): Order[];
  getOrder(orderId: string, shopId?: string): Order | null;
  getLatestConfirmedOrder(customerId: string, shopId?: string): Order | null;
  createOrder(input: CreateOrderInput, shopId?: string): Order;
  updateOrderStatus(
    orderId: string,
    updates: { status?: OrderStatus; deliveryStatus?: DeliveryStatus },
    shopId?: string,
  ): Order | null;

  listPayments(filters?: { customerId?: string; shopId?: string }): Payment[];
  recordPayment(input: RecordPaymentInput, shopId?: string): { payment: Payment; duplicate: boolean; outstanding: number };

  listPromises(filters?: { customerId?: string; shopId?: string; referenceDate?: string }): PaymentPromise[];
  createPromise(input: CreatePromiseInput, shopId?: string): PaymentPromise;
  updatePromise(
    promiseId: string,
    updates: { status?: PromiseStatus; promisedDate?: string; amount?: number; reminderDraft?: string; note?: string },
    shopId?: string,
  ): PaymentPromise | null;

  getCustomerBalance(customerId: string, shopId?: string): number;
  getDashboardData(referenceDate?: string, shopId?: string): DashboardData;
  getDailyBriefing(date?: string, shopId?: string): DailyBriefingData;

  resetDemoData(shopId?: string): void;
}
