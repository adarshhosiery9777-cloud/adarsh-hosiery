export type Language = 'en' | 'hi';

export type UserRole = 'owner' | 'admin' | 'accounts' | 'orders' | 'customer';

export type StaffPermission =
  | 'manage_customers'
  | 'view_ledger'
  | 'post_sales'
  | 'manage_payments'
  | 'verify_payments'
  | 'approve_adjustments'
  | 'manage_receipts'
  | 'manage_orders'
  | 'manage_products'
  | 'manage_inventory'
  | 'view_reports'
  | 'export_reports'
  | 'manage_staff'
  | 'manage_settings'
  | 'view_audit';

export interface AppUser {
  uid: string;
  email: string;
  phone: string;
  displayName: string;
  role: UserRole;
  customerId?: string;
  permissions: StaffPermission[];
  status: 'active' | 'pending_approval' | 'suspended';
  lastLoginAt?: string;
  createdAt: string;
  password?: string; // Used ONLY in local demo mode
}

export interface Customer {
  id: string;
  customerCode: string; // e.g. CUST-1001
  shopName: string;
  ownerName: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  billingAddress: string;
  shippingAddress?: string;
  gstin?: string;
  status: 'active' | 'pending_approval' | 'suspended';
  openingBalance: number;
  currentBalance: number; // Always derived from Opening + Debits - Credits
  inviteCode?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  nameEn: string;
  nameHi: string;
  slug: string;
  parentId?: string | null;
  descriptionEn?: string;
  descriptionHi?: string;
  imageUrl: string;
  sortOrder: number;
  active: boolean;
}

export interface ProductVariant {
  id: string;
  label: string; // e.g. "Size M (85 cm) — Assorted 10 pcs"
  size?: string;
  color?: string;
  model?: string;
  packCount: number; // number of pieces per unit/box/pack
  skuSuffix: string;
  priceOverride?: number;
  stock: number;
}

export interface PriceSlab {
  minQty: number;
  maxQty?: number | null; // null means "+"
  price: number; // per unit price
  label?: string;
}

export interface Product {
  id: string;
  sku: string;
  nameEn: string;
  nameHi: string;
  categoryId: string;
  subcategoryId?: string | null;
  descriptionEn: string;
  descriptionHi: string;
  images: string[];
  unit: 'Box' | 'Dozen' | 'Pack' | 'Piece' | 'Bundle';
  unitHi: string;
  moq: number;
  qtyIncrement: number;
  stock: number;
  basePrice: number; // price per unit (before GST)
  mrp?: number;
  gstRate: number; // e.g. 5 or 12
  hsnCode?: string;
  variants: ProductVariant[];
  priceSlabs: PriceSlab[];
  featured: boolean;
  bestSeller: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  variantId?: string;
  qty: number;
}

export type OrderStatus = 'pending' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';
export type PaymentMethod = 'upi' | 'bank_transfer' | 'cod' | 'credit';
export type PaymentRecordStatus = 'pending' | 'verified' | 'failed' | 'reversed';
export type DeliveryMethod = 'pickup' | 'local_delivery' | 'courier';

export interface OrderItem {
  productId: string;
  productName: string;
  sku: string;
  variantId?: string;
  variantLabel?: string;
  unit: string;
  qty: number;
  unitPrice: number;
  gstRate: number;
  lineSubtotal: number;
  lineTax: number;
  lineTotal: number;
  imageUrl?: string;
}

export interface OrderTimelineEvent {
  status: OrderStatus;
  at: string;
  by: string;
  note?: string;
}

export interface Order {
  id: string;
  orderNumber: string; // ORD-1001
  customerId: string;
  customerName: string;
  shopName: string;
  items: OrderItem[];
  subtotal: number;
  taxTotal: number;
  total: number;
  gstApplied: boolean;
  orderNotes?: string;
  deliveryMethod: DeliveryMethod;
  shippingAddress?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: 'unpaid' | 'submitted_unverified' | 'partial' | 'paid' | 'credit_posted';
  paymentRef?: string;
  status: OrderStatus;
  invoiceId?: string;
  invoiceNumber?: string;
  cancelReason?: string;
  refundAdjustmentId?: string;
  timeline: OrderTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string; // INV-1001
  customerId: string;
  orderId?: string;
  orderNumber?: string;
  items: OrderItem[];
  subtotal: number;
  taxTotal: number;
  total: number;
  gstApplied: boolean;
  notes?: string;
  status: 'posted' | 'cancelled';
  postedBy: string;
  postedAt: string;
}

export interface PaymentRecord {
  id: string;
  paymentNumber: string; // PAY-1001
  customerId: string;
  orderId?: string;
  invoiceId?: string;
  amount: number;
  date: string; // transaction date YYYY-MM-DD
  mode: Exclude<PaymentMethod, 'credit'> | 'cash';
  reference: string; // UPI/Bank UTR/cheque/cash ref
  purpose: string; // e.g. "Against INV-1002" / "Outstanding balance" / "Advance"
  notes?: string;
  status: PaymentRecordStatus;
  receiptId?: string;
  receiptNumber?: string;
  linkedReversalPaymentId?: string;
  reversalOfPaymentId?: string;
  reversalReason?: string;
  recordedBy: string;
  recordedAt: string;
  verifiedBy?: string;
  verifiedAt?: string;
  failedReason?: string;
}

export interface Receipt {
  id: string;
  receiptNumber: string; // REC-1011
  paymentId: string;
  customerId: string;
  amount: number;
  amountInWords: string;
  date: string;
  mode: string;
  reference: string;
  purpose: string;
  previousBalance: number;
  remainingBalance: number;
  businessSnapshot: {
    brandName: string;
    tagline: string;
    logoUrl?: string;
    stampUrl?: string;
    address: string;
    phone: string;
    whatsapp: string;
    email: string;
    gstin: string;
    receiptFooter: string;
    authorizedSignatory: string;
  };
  customerSnapshot: {
    customerCode: string;
    shopName: string;
    ownerName: string;
    phone: string;
    address: string;
    gstin?: string;
  };
  status: 'issued' | 'reversed';
  reversedReason?: string;
  originalAmount?: number;
  lastEditedAt?: string;
  lastEditedBy?: string;
  lastEditedByRole?: string;
  editReason?: string;
  issuedBy: string;
  issuedByRole?: string;
  issuedAt: string;
}

export type LedgerEntryType =
  | 'opening'
  | 'sale_invoice'
  | 'payment_credit'
  | 'adjustment_debit'
  | 'adjustment_credit'
  | 'reversal_debit'
  | 'reversal_credit';

export interface LedgerEntry {
  id: string;
  customerId: string;
  transactionDate: string; // YYYY-MM-DD
  postingDate: string; // ISO
  type: LedgerEntryType;
  referenceType: 'OPEN' | 'INV' | 'REC' | 'ADJ' | 'REV';
  referenceNumber: string;
  referenceId?: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
  status: 'posted' | 'pending';
  reason?: string;
  approvedBy?: string;
}

export interface Adjustment {
  id: string;
  adjustmentNumber: string; // ADJ-1001
  customerId: string;
  relatedRef?: string;
  direction: 'debit' | 'credit';
  amount: number;
  reason: string;
  status: 'approved';
  createdBy: string;
  approvedBy: string;
  approvedAt: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  customerId: string;
  customerName: string;
  shopName: string;
  category: 'ledger_mismatch' | 'missing_receipt' | 'order_issue' | 'profile_correction' | 'other';
  subject: string;
  message: string;
  relatedRef?: string;
  status: 'open' | 'in_review' | 'resolved' | 'closed';
  resolution?: string;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface AppNotification {
  id: string;
  userId?: string;
  customerId?: string;
  audience: 'customer' | 'admin' | 'all';
  title: string;
  titleHi?: string;
  message: string;
  messageHi?: string;
  link?: string;
  readBy: string[];
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: 'customer' | 'product' | 'order' | 'invoice' | 'payment' | 'receipt' | 'adjustment' | 'staff' | 'settings' | 'ticket';
  entityId: string;
  summary: string;
  reason?: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  timestamp: string;
}

export interface BusinessSettings {
  brandName: string;
  taglineEn: string;
  taglineHi: string;
  logoUrl: string;
  stampUrl: string;
  address: string;
  cityState: string;
  phone: string;
  altPhone?: string;
  whatsapp: string;
  email: string;
  gstin: string;
  upiId: string;
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bankIfsc: string;
  receiptFooter: string;
  authorizedSignatory: string;
  allowGuestCheckout: boolean;
  registrationMode: 'open' | 'admin_approval' | 'invite_only';
  orderApprovalMode: 'admin_approval' | 'auto_confirm';
  enableGst: boolean;
  enabledPaymentMethods: {
    upi: boolean;
    bank_transfer: boolean;
    cod: boolean;
    credit: boolean;
  };
  enabledDeliveryMethods: {
    pickup: boolean;
    local_delivery: boolean;
    courier: boolean;
  };
  weeklyStatementDay: string;
  defaultLanguage: Language;
  socialLinks: {
    instagram?: string;
    facebook?: string;
    youtube?: string;
  };
  policiesNote: string;
}

export interface Counters {
  customer: number;
  order: number;
  invoice: number;
  payment: number;
  receipt: number;
  adjustment: number;
  ticket: number;
}

export interface AppDatabase {
  settings: BusinessSettings;
  counters: Counters;
  users: AppUser[];
  customers: Customer[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  receipts: Receipt[];
  ledgerEntries: LedgerEntry[];
  adjustments: Adjustment[];
  supportTickets: SupportTicket[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
}
