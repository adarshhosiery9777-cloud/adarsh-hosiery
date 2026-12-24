import type {
  Adjustment,
  AppDatabase,
  AppNotification,
  AppUser,
  AuditLog,
  BusinessSettings,
  CartItem,
  Category,
  Customer,
  DeliveryMethod,
  Invoice,
  LedgerEntry,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentRecord,
  Product,
  Receipt,
  StaffPermission,
  SupportTicket,
  UserRole,
} from '../types';
import { amountToIndianWords, genId, getEffectiveUnitPrice, normalizePhone, todayISO } from '../utils/format';

export const ROLE_DEFAULT_PERMISSIONS: Record<UserRole, StaffPermission[]> = {
  owner: [
    'manage_customers', 'view_ledger', 'post_sales', 'manage_payments', 'verify_payments',
    'approve_adjustments', 'manage_receipts', 'manage_orders', 'manage_products',
    'manage_inventory', 'view_reports', 'export_reports', 'manage_staff', 'manage_settings', 'view_audit',
  ],
  admin: [
    'manage_customers', 'view_ledger', 'post_sales', 'manage_payments', 'verify_payments',
    'approve_adjustments', 'manage_receipts', 'manage_orders', 'manage_products',
    'manage_inventory', 'view_reports', 'export_reports', 'view_audit',
  ],
  accounts: [
    'view_ledger', 'post_sales', 'manage_payments', 'verify_payments',
    'manage_receipts', 'view_reports', 'export_reports',
  ],
  orders: ['manage_orders', 'manage_products', 'manage_inventory', 'view_reports'],
  customer: [],
};

export function hasPermission(user: AppUser | null, perm: StaffPermission): boolean {
  if (!user) return false;
  if (user.role === 'owner') return true;
  return user.permissions.includes(perm);
}

export function isStaffRole(user: AppUser | null): boolean {
  if (!user) return false;
  return ['owner', 'admin', 'accounts', 'orders'].includes(user.role);
}

function appendAudit(
  db: AppDatabase,
  actor: AppUser,
  entry: Omit<AuditLog, 'id' | 'actorUid' | 'actorName' | 'actorRole' | 'timestamp'>
) {
  db.auditLogs.unshift({
    id: genId('aud'),
    actorUid: actor.uid,
    actorName: actor.displayName,
    actorRole: actor.role,
    timestamp: new Date().toISOString(),
    ...entry,
  });
}

function appendNotification(db: AppDatabase, n: Omit<AppNotification, 'id' | 'readBy' | 'createdAt'>) {
  db.notifications.unshift({
    id: genId('ntf'),
    readBy: [],
    createdAt: new Date().toISOString(),
    ...n,
  });
}

export function recomputeCustomerLedger(db: AppDatabase, customerId: string): number {
  const customer = db.customers.find((c) => c.id === customerId);
  const custEntries = db.ledgerEntries
    .filter((e) => e.customerId === customerId)
    .sort((a, b) => {
      if (a.type === 'opening') return -1;
      if (b.type === 'opening') return 1;
      const d = a.transactionDate.localeCompare(b.transactionDate);
      if (d !== 0) return d;
      return a.postingDate.localeCompare(b.postingDate);
    });

  let balance = 0;
  for (const e of custEntries) {
    if (e.status === 'posted') {
      balance = Math.round((balance + e.debit - e.credit) * 100) / 100;
    }
    e.runningBalance = balance;
  }

  if (customer) {
    customer.currentBalance = balance;
    customer.updatedAt = new Date().toISOString();
  }
  return balance;
}

export function computeCartSummary(db: AppDatabase, cart: CartItem[]) {
  const items: (OrderItem & { availableStock: number; moq: number; qtyIncrement: number; valid: boolean })[] = [];
  for (const ci of cart) {
    const prod = db.products.find((p) => p.id === ci.productId);
    if (!prod || !prod.active) continue;
    const variant = ci.variantId ? prod.variants.find((v) => v.id === ci.variantId) : prod.variants[0];
    const { unitPrice } = getEffectiveUnitPrice(prod, ci.qty, variant);
    const avail = variant ? variant.stock : prod.stock;
    const moqOk = ci.qty >= prod.moq;
    const incOk = (ci.qty - prod.moq) % prod.qtyIncrement === 0;
    const stockOk = ci.qty <= avail;
    const lineSubtotal = Math.round(unitPrice * ci.qty * 100) / 100;
    const lineTax = db.settings.enableGst ? Math.round(((lineSubtotal * prod.gstRate) / 100) * 100) / 100 : 0;
    items.push({
      productId: prod.id,
      productName: prod.nameEn,
      sku: variant ? `${prod.sku}-${variant.skuSuffix}` : prod.sku,
      variantId: variant?.id,
      variantLabel: variant?.label,
      unit: prod.unit,
      qty: ci.qty,
      unitPrice,
      gstRate: prod.gstRate,
      lineSubtotal,
      lineTax,
      lineTotal: Math.round((lineSubtotal + lineTax) * 100) / 100,
      imageUrl: prod.images[0],
      availableStock: avail,
      moq: prod.moq,
      qtyIncrement: prod.qtyIncrement,
      valid: moqOk && incOk && stockOk,
    });
  }
  const subtotal = Math.round(items.reduce((a, b) => a + b.lineSubtotal, 0) * 100) / 100;
  const taxTotal = Math.round(items.reduce((a, b) => a + b.lineTax, 0) * 100) / 100;
  const total = Math.round((subtotal + taxTotal) * 100) / 100;
  return { items, subtotal, taxTotal, total, allValid: items.length > 0 && items.every((i) => i.valid) };
}

export function cloneDb(db: AppDatabase): AppDatabase {
  return JSON.parse(JSON.stringify(db)) as AppDatabase;
}

export function registerCustomerAction(
  prev: AppDatabase,
  payload: {
    shopName: string;
    ownerName: string;
    phone: string;
    whatsapp?: string;
    email: string;
    password: string;
    billingAddress: string;
    gstin?: string;
    inviteCode?: string;
  }
): { db: AppDatabase; user: AppUser; customer: Customer } {
  const db = cloneDb(prev);
  const normPhone = normalizePhone(payload.phone);
  if (db.users.some((u) => normalizePhone(u.phone) === normPhone || u.email.toLowerCase() === payload.email.toLowerCase())) {
    throw new Error('An account with this mobile number or email already exists.');
  }

  db.counters.customer += 1;
  const customerCode = `CUST-${db.counters.customer}`;
  const isOpen = db.settings.registrationMode === 'open';
  const status = isOpen ? 'active' : 'pending_approval';
  const now = new Date().toISOString();

  const customer: Customer = {
    id: genId('cust'),
    customerCode,
    shopName: payload.shopName.trim(),
    ownerName: payload.ownerName.trim(),
    phone: normPhone,
    whatsapp: payload.whatsapp ? normalizePhone(payload.whatsapp) : normPhone,
    email: payload.email.trim().toLowerCase(),
    billingAddress: payload.billingAddress.trim(),
    shippingAddress: payload.billingAddress.trim(),
    gstin: payload.gstin?.trim().toUpperCase() || '',
    status,
    openingBalance: 0,
    currentBalance: 0,
    inviteCode: payload.inviteCode?.trim(),
    createdAt: now,
    updatedAt: now,
  };

  const user: AppUser = {
    uid: genId('u'),
    email: payload.email.trim().toLowerCase(),
    phone: normPhone,
    displayName: payload.ownerName.trim(),
    role: 'customer',
    customerId: customer.id,
    permissions: [],
    status,
    password: payload.password,
    createdAt: now,
  };

  db.customers.unshift(customer);
  db.users.push(user);

  if (status === 'pending_approval') {
    appendNotification(db, {
      audience: 'admin',
      title: `New Customer Registration: ${customer.shopName}`,
      titleHi: `नया ग्राहक पंजीकरण: ${customer.shopName}`,
      message: `${customer.ownerName} (${customer.phone}) is awaiting Admin approval.`,
      link: '/admin/customers',
    });
  }

  return { db, user, customer };
}

export function createOrderAction(
  prev: AppDatabase,
  actor: AppUser,
  payload: {
    customerId: string;
    cart: CartItem[];
    deliveryMethod: DeliveryMethod;
    shippingAddress?: string;
    paymentMethod: PaymentMethod;
    paymentRef?: string;
    orderNotes?: string;
  }
): { db: AppDatabase; order: Order } {
  const db = cloneDb(prev);
  const customer = db.customers.find((c) => c.id === payload.customerId);
  if (!customer) throw new Error('Customer record not found.');
  if (customer.status !== 'active') throw new Error('Your account is not active yet. Please contact Admin.');

  const summary = computeCartSummary(db, payload.cart);
  if (summary.items.length === 0) throw new Error('Cart is empty.');
  if (!summary.allValid) throw new Error('Please verify MOQ, quantity increments, and available stock.');

  db.counters.order += 1;
  const orderNumber = `ORD-${db.counters.order}`;
  const now = new Date().toISOString();
  const autoConfirm = db.settings.orderApprovalMode === 'auto_confirm';
  const initialStatus: OrderStatus = autoConfirm ? 'confirmed' : 'pending';

  const hasRef = Boolean(payload.paymentRef?.trim());
  const paymentStatus: Order['paymentStatus'] =
    hasRef && (payload.paymentMethod === 'upi' || payload.paymentMethod === 'bank_transfer')
      ? 'submitted_unverified'
      : 'unpaid';

  const order: Order = {
    id: genId('ord'),
    orderNumber,
    customerId: customer.id,
    customerName: customer.ownerName,
    shopName: customer.shopName,
    items: summary.items.map(({ availableStock, moq, qtyIncrement, valid, ...rest }) => rest),
    subtotal: summary.subtotal,
    taxTotal: summary.taxTotal,
    total: summary.total,
    gstApplied: db.settings.enableGst,
    orderNotes: payload.orderNotes?.trim() || '',
    deliveryMethod: payload.deliveryMethod,
    shippingAddress: payload.shippingAddress?.trim() || customer.shippingAddress || customer.billingAddress,
    paymentMethod: payload.paymentMethod,
    paymentStatus,
    paymentRef: payload.paymentRef?.trim() || '',
    status: initialStatus,
    timeline: [
      { status: 'pending', at: now, by: actor.displayName },
      ...(autoConfirm ? [{ status: 'confirmed' as const, at: now, by: 'System (Auto-confirm)' }] : []),
    ],
    createdAt: now,
    updatedAt: now,
  };

  db.orders.unshift(order);

  // If customer supplied a payment ref, create a PENDING payment record (never reduces balance!)
  if (paymentStatus === 'submitted_unverified' && payload.paymentRef?.trim()) {
    db.counters.payment += 1;
    const pay: PaymentRecord = {
      id: genId('pay'),
      paymentNumber: `PAY-${db.counters.payment}`,
      customerId: customer.id,
      orderId: order.id,
      amount: order.total,
      date: todayISO(),
      mode: payload.paymentMethod === 'bank_transfer' ? 'bank_transfer' : 'upi',
      reference: payload.paymentRef.trim(),
      purpose: `Checkout payment submitted for ${orderNumber} (awaiting verification)`,
      status: 'pending',
      recordedBy: actor.displayName,
      recordedAt: now,
    };
    db.payments.unshift(pay);
  }

  appendAudit(db, actor, {
    action: 'CREATE_ORDER',
    entityType: 'order',
    entityId: order.id,
    summary: `Placed order ${orderNumber} (${order.total}) for ${customer.shopName}`,
  });

  appendNotification(db, {
    audience: 'admin',
    title: `New Order ${orderNumber}`,
    titleHi: `नया ऑर्डर ${orderNumber}`,
    message: `${customer.shopName} placed a wholesale order of ₹${order.total.toLocaleString('en-IN')}.`,
    link: '/admin/orders',
  });

  if (paymentStatus === 'submitted_unverified' && payload.paymentRef?.trim()) {
    appendNotification(db, {
      audience: 'admin',
      title: `Payment Submitted — Verify (${orderNumber})`,
      titleHi: `भुगतान प्राप्त — सत्यापन आवश्यक (${orderNumber})`,
      message: `${customer.shopName} submitted a payment reference (${payload.paymentRef.trim()}). Review in Payment Verification.`,
      link: '/admin/payments',
    });
  }

  return { db, order };
}

export function postInvoiceAction(
  prev: AppDatabase,
  actor: AppUser,
  payload: {
    customerId: string;
    orderId?: string;
    items: OrderItem[];
    notes?: string;
    transactionDate?: string;
    deductStock?: boolean;
  }
): { db: AppDatabase; invoice: Invoice } {
  if (!hasPermission(actor, 'post_sales')) throw new Error('Permission denied: cannot post sales/invoices.');
  const db = cloneDb(prev);
  const customer = db.customers.find((c) => c.id === payload.customerId);
  if (!customer) throw new Error('Customer not found.');
  if (!payload.items.length) throw new Error('Invoice must contain at least one item.');

  const subtotal = Math.round(payload.items.reduce((a, b) => a + b.lineSubtotal, 0) * 100) / 100;
  const taxTotal = Math.round(payload.items.reduce((a, b) => a + b.lineTax, 0) * 100) / 100;
  const total = Math.round((subtotal + taxTotal) * 100) / 100;

  db.counters.invoice += 1;
  const invoiceNumber = `INV-${db.counters.invoice}`;
  const now = new Date().toISOString();
  const txDate = payload.transactionDate || todayISO();

  const order = payload.orderId ? db.orders.find((o) => o.id === payload.orderId) : undefined;

  const invoice: Invoice = {
    id: genId('inv'),
    invoiceNumber,
    customerId: customer.id,
    orderId: order?.id,
    orderNumber: order?.orderNumber,
    items: payload.items,
    subtotal,
    taxTotal,
    total,
    gstApplied: taxTotal > 0,
    notes: payload.notes?.trim() || '',
    status: 'posted',
    postedBy: actor.displayName,
    postedAt: now,
  };
  db.invoices.unshift(invoice);

  // Create immutable ledger DEBIT
  const led: LedgerEntry = {
    id: genId('led'),
    customerId: customer.id,
    transactionDate: txDate,
    postingDate: now,
    type: 'sale_invoice',
    referenceType: 'INV',
    referenceNumber: invoiceNumber,
    referenceId: invoice.id,
    description: order ? `Wholesale Sale Invoice (${order.orderNumber})` : `Wholesale Sale Invoice${payload.notes ? ` — ${payload.notes}` : ''}`,
    debit: total,
    credit: 0,
    runningBalance: 0,
    status: 'posted',
    approvedBy: actor.displayName,
  };
  db.ledgerEntries.push(led);
  recomputeCustomerLedger(db, customer.id);

  if (order) {
    order.invoiceId = invoice.id;
    order.invoiceNumber = invoiceNumber;
    if (order.paymentMethod === 'credit') {
      order.paymentStatus = 'credit_posted';
    }
    order.updatedAt = now;
  }

  // Deduct inventory if requested
  if (payload.deductStock !== false) {
    for (const item of payload.items) {
      const prod = db.products.find((p) => p.id === item.productId);
      if (!prod) continue;
      if (item.variantId) {
        const v = prod.variants.find((vr) => vr.id === item.variantId);
        if (v) v.stock = Math.max(0, v.stock - item.qty);
        prod.stock = prod.variants.reduce((acc, vr) => acc + vr.stock, 0);
      } else {
        prod.stock = Math.max(0, prod.stock - item.qty);
      }
      prod.updatedAt = now;
    }
  }

  appendAudit(db, actor, {
    action: 'POST_INVOICE',
    entityType: 'invoice',
    entityId: invoice.id,
    summary: `Posted ${invoiceNumber} (₹${total.toLocaleString('en-IN')}) to ${customer.shopName} ledger`,
    after: { invoiceNumber, total, customerCode: customer.customerCode },
  });

  appendNotification(db, {
    customerId: customer.id,
    audience: 'customer',
    title: `Invoice ${invoiceNumber} Posted`,
    titleHi: `इनवॉइस ${invoiceNumber} पोस्ट हुआ`,
    message: `A new invoice has been posted to your ledger. Login to My Ledger to review.`,
    link: '/portal/ledger',
  });

  return { db, invoice };
}

export function updateOrderStatusAction(
  prev: AppDatabase,
  actor: AppUser,
  payload: { orderId: string; nextStatus: OrderStatus; note?: string; cancelReason?: string; autoPostInvoice?: boolean }
): AppDatabase {
  if (!hasPermission(actor, 'manage_orders')) throw new Error('Permission denied: cannot update orders.');
  let db = cloneDb(prev);
  const order = db.orders.find((o) => o.id === payload.orderId);
  if (!order) throw new Error('Order not found.');
  const oldStatus = order.status;
  if (oldStatus === 'cancelled') throw new Error('Cancelled orders cannot be reopened.');

  const now = new Date().toISOString();
  order.status = payload.nextStatus;
  order.updatedAt = now;
  if (payload.nextStatus === 'cancelled') {
    order.cancelReason = payload.cancelReason?.trim() || 'Cancelled by Admin';
  }
  order.timeline.push({
    status: payload.nextStatus,
    at: now,
    by: actor.displayName,
    note: payload.cancelReason || payload.note,
  });

  appendAudit(db, actor, {
    action: 'UPDATE_ORDER_STATUS',
    entityType: 'order',
    entityId: order.id,
    summary: `Order ${order.orderNumber} changed from ${oldStatus} to ${payload.nextStatus}`,
    reason: payload.cancelReason || payload.note,
    before: { status: oldStatus },
    after: { status: payload.nextStatus },
  });

  appendNotification(db, {
    customerId: order.customerId,
    audience: 'customer',
    title: `Order ${order.orderNumber} — ${payload.nextStatus.toUpperCase()}`,
    message: `Your order status is now ${payload.nextStatus}.${payload.cancelReason ? ` Reason: ${payload.cancelReason}` : ''}`,
    link: '/portal/orders',
  });

  // Optionally post invoice on confirmation if none exists yet
  if (payload.nextStatus === 'confirmed' && payload.autoPostInvoice && !order.invoiceId) {
    const res = postInvoiceAction(db, actor, {
      customerId: order.customerId,
      orderId: order.id,
      items: order.items,
      notes: `Auto-posted from confirmed order ${order.orderNumber}`,
      deductStock: true,
    });
    db = res.db;
  }

  // If cancelling an order that already had an invoice, create a traceable credit adjustment
  if (payload.nextStatus === 'cancelled' && order.invoiceId) {
    const inv = db.invoices.find((i) => i.id === order.invoiceId);
    if (inv && inv.status === 'posted') {
      inv.status = 'cancelled';
      db.counters.adjustment += 1;
      const adjNo = `ADJ-${db.counters.adjustment}`;
      const adj: Adjustment = {
        id: genId('adj'),
        adjustmentNumber: adjNo,
        customerId: order.customerId,
        relatedRef: inv.invoiceNumber,
        direction: 'credit',
        amount: inv.total,
        reason: `Order ${order.orderNumber} cancelled: ${order.cancelReason}`,
        status: 'approved',
        createdBy: actor.displayName,
        approvedBy: actor.displayName,
        approvedAt: now,
      };
      db.adjustments.unshift(adj);
      db.ledgerEntries.push({
        id: genId('led'),
        customerId: order.customerId,
        transactionDate: todayISO(),
        postingDate: now,
        type: 'adjustment_credit',
        referenceType: 'ADJ',
        referenceNumber: adjNo,
        referenceId: adj.id,
        description: `Cancellation Credit (${order.orderNumber} / ${inv.invoiceNumber})`,
        debit: 0,
        credit: inv.total,
        runningBalance: 0,
        status: 'posted',
        reason: order.cancelReason,
        approvedBy: actor.displayName,
      });
      recomputeCustomerLedger(db, order.customerId);
      order.refundAdjustmentId = adj.id;

      // Restore stock
      for (const item of order.items) {
        const prod = db.products.find((p) => p.id === item.productId);
        if (!prod) continue;
        if (item.variantId) {
          const v = prod.variants.find((vr) => vr.id === item.variantId);
          if (v) v.stock += item.qty;
          prod.stock = prod.variants.reduce((acc, vr) => acc + vr.stock, 0);
        } else {
          prod.stock += item.qty;
        }
      }
    }
  }

  return db;
}

export function recordPaymentAction(
  prev: AppDatabase,
  actor: AppUser,
  payload: {
    customerId: string;
    amount: number;
    date: string;
    mode: PaymentRecord['mode'];
    reference: string;
    purpose: string;
    orderId?: string;
    invoiceId?: string;
    notes?: string;
    verifyImmediately?: boolean;
  }
): { db: AppDatabase; payment: PaymentRecord; receipt?: Receipt } {
  if (!hasPermission(actor, 'manage_payments')) throw new Error('Permission denied: cannot record payments.');
  if (!(payload.amount > 0)) throw new Error('Payment amount must be greater than zero.');
  let db = cloneDb(prev);
  const customer = db.customers.find((c) => c.id === payload.customerId);
  if (!customer) throw new Error('Customer not found.');

  db.counters.payment += 1;
  const now = new Date().toISOString();
  const payment: PaymentRecord = {
    id: genId('pay'),
    paymentNumber: `PAY-${db.counters.payment}`,
    customerId: customer.id,
    orderId: payload.orderId,
    invoiceId: payload.invoiceId,
    amount: Math.round(payload.amount * 100) / 100,
    date: payload.date || todayISO(),
    mode: payload.mode,
    reference: payload.reference.trim(),
    purpose: payload.purpose.trim() || 'Against Outstanding Balance',
    notes: payload.notes?.trim() || '',
    status: 'pending',
    recordedBy: actor.displayName,
    recordedAt: now,
  };
  db.payments.unshift(payment);

  appendAudit(db, actor, {
    action: 'RECORD_PAYMENT',
    entityType: 'payment',
    entityId: payment.id,
    summary: `Recorded pending payment ${payment.paymentNumber} (₹${payment.amount}) for ${customer.shopName}`,
  });

  if (payload.verifyImmediately && hasPermission(actor, 'verify_payments')) {
    const verified = verifyPaymentAction(db, actor, payment.id);
    const updatedPay = verified.db.payments.find((p) => p.id === payment.id)!;
    return { db: verified.db, payment: updatedPay, receipt: verified.receipt };
  }

  return { db, payment };
}

// Atomic payment verification -> Sequential REC# -> Immutable Ledger Credit -> Customer Balance Update -> Receipt Snapshot
export function verifyPaymentAction(
  prev: AppDatabase,
  actor: AppUser,
  paymentId: string
): { db: AppDatabase; receipt: Receipt } {
  if (!hasPermission(actor, 'verify_payments')) throw new Error('Permission denied: only authorized Admin/Accounts staff can verify payments.');
  const db = cloneDb(prev);
  const payment = db.payments.find((p) => p.id === paymentId);
  if (!payment) throw new Error('Payment record not found.');
  if (payment.status !== 'pending') throw new Error(`Only pending payments can be verified (current: ${payment.status}).`);
  const customer = db.customers.find((c) => c.id === payment.customerId);
  if (!customer) throw new Error('Customer not found.');

  const now = new Date().toISOString();
  const previousBalance = recomputeCustomerLedger(db, customer.id);

  // Increment sequential receipt counter
  db.counters.receipt += 1;
  const receiptNumber = `REC-${db.counters.receipt}`;
  const receiptId = genId('rec');

  // Create immutable ledger CREDIT entry
  const led: LedgerEntry = {
    id: genId('led'),
    customerId: customer.id,
    transactionDate: payment.date,
    postingDate: now,
    type: 'payment_credit',
    referenceType: 'REC',
    referenceNumber: receiptNumber,
    referenceId: receiptId,
    description: `Verified Payment Received (${payment.mode.toUpperCase()}${payment.reference ? ` • ${payment.reference}` : ''})`,
    debit: 0,
    credit: payment.amount,
    runningBalance: 0,
    status: 'posted',
    approvedBy: actor.displayName,
  };
  db.ledgerEntries.push(led);
  const remainingBalance = recomputeCustomerLedger(db, customer.id);

  const receipt: Receipt = {
    id: receiptId,
    receiptNumber,
    paymentId: payment.id,
    customerId: customer.id,
    amount: payment.amount,
    amountInWords: amountToIndianWords(payment.amount),
    date: payment.date,
    mode: payment.mode,
    reference: payment.reference,
    purpose: payment.purpose,
    previousBalance,
    remainingBalance,
    businessSnapshot: {
      brandName: db.settings.brandName,
      tagline: db.settings.taglineEn,
      logoUrl: db.settings.logoUrl,
      stampUrl: db.settings.stampUrl,
      address: `${db.settings.address}, ${db.settings.cityState}`,
      phone: db.settings.altPhone ? `${db.settings.phone} / ${db.settings.altPhone}` : db.settings.phone,
      whatsapp: db.settings.whatsapp,
      email: db.settings.email,
      gstin: db.settings.gstin,
      receiptFooter: db.settings.receiptFooter,
      authorizedSignatory: db.settings.authorizedSignatory,
    },
    customerSnapshot: {
      customerCode: customer.customerCode,
      shopName: customer.shopName,
      ownerName: customer.ownerName,
      phone: customer.phone,
      address: customer.billingAddress,
      gstin: customer.gstin,
    },
    status: 'issued',
    issuedBy: actor.displayName,
    issuedByRole: actor.role,
    issuedAt: now,
  };
  db.receipts.unshift(receipt);

  payment.status = 'verified';
  payment.receiptId = receiptId;
  payment.receiptNumber = receiptNumber;
  payment.verifiedBy = actor.displayName;
  payment.verifiedAt = now;

  if (payment.orderId) {
    const order = db.orders.find((o) => o.id === payment.orderId);
    if (order) {
      order.paymentStatus = payment.amount >= order.total ? 'paid' : 'partial';
    }
  }

  appendAudit(db, actor, {
    action: 'VERIFY_PAYMENT',
    entityType: 'payment',
    entityId: payment.id,
    summary: `Verified ${payment.paymentNumber} (₹${payment.amount}) for ${customer.shopName} and issued ${receiptNumber}`,
    after: { receiptNumber, previousBalance, remainingBalance },
  });

  appendNotification(db, {
    customerId: customer.id,
    audience: 'customer',
    title: `Payment Verified — Receipt ${receiptNumber}`,
    titleHi: `भुगतान सत्यापित — रसीद ${receiptNumber}`,
    message: `Your payment receipt ${receiptNumber} is now available. Log in securely to view or download PDF.`,
    link: '/portal/receipts',
  });

  return { db, receipt };
}

export function markPaymentFailedAction(
  prev: AppDatabase,
  actor: AppUser,
  paymentId: string,
  reason: string
): AppDatabase {
  if (!hasPermission(actor, 'verify_payments')) throw new Error('Permission denied.');
  const db = cloneDb(prev);
  const payment = db.payments.find((p) => p.id === paymentId);
  if (!payment || payment.status !== 'pending') throw new Error('Only pending payments can be marked failed.');
  payment.status = 'failed';
  payment.failedReason = reason.trim() || 'Not received / Verification failed';
  payment.verifiedBy = actor.displayName;
  payment.verifiedAt = new Date().toISOString();

  appendAudit(db, actor, {
    action: 'FAIL_PAYMENT',
    entityType: 'payment',
    entityId: payment.id,
    summary: `Marked payment ${payment.paymentNumber} as FAILED`,
    reason: payment.failedReason,
  });

  appendNotification(db, {
    customerId: payment.customerId,
    audience: 'customer',
    title: `Payment ${payment.paymentNumber} Verification Failed`,
    titleHi: `भुगतान ${payment.paymentNumber} सत्यापन असफल`,
    message: `A submitted payment could not be verified. Sign in securely to Payment History for details.`,
    link: '/portal/payments',
  });
  return db;
}

// Reversal preserves the ORIGINAL receipt and payment record, and creates a linked reversal debit in ledger!
export function reversePaymentAction(
  prev: AppDatabase,
  actor: AppUser,
  paymentId: string,
  reason: string
): AppDatabase {
  if (!hasPermission(actor, 'verify_payments')) throw new Error('Permission denied.');
  if (!reason.trim()) throw new Error('A clear reason is required to reverse a verified payment.');
  const db = cloneDb(prev);
  const payment = db.payments.find((p) => p.id === paymentId);
  if (!payment || payment.status !== 'verified') throw new Error('Only verified payments can be reversed.');
  const now = new Date().toISOString();

  payment.status = 'reversed';
  payment.reversalReason = reason.trim();

  const receipt = db.receipts.find((r) => r.id === payment.receiptId);
  if (receipt) {
    receipt.status = 'reversed';
    receipt.reversedReason = reason.trim();
  }

  db.counters.adjustment += 1;
  const revRef = `REV-${db.counters.adjustment}`;
  db.ledgerEntries.push({
    id: genId('led'),
    customerId: payment.customerId,
    transactionDate: todayISO(),
    postingDate: now,
    type: 'reversal_debit',
    referenceType: 'REV',
    referenceNumber: revRef,
    referenceId: payment.id,
    description: `Reversal of ${payment.receiptNumber || payment.paymentNumber}`,
    debit: payment.amount,
    credit: 0,
    runningBalance: 0,
    status: 'posted',
    reason: reason.trim(),
    approvedBy: actor.displayName,
  });
  recomputeCustomerLedger(db, payment.customerId);

  appendAudit(db, actor, {
    action: 'REVERSE_PAYMENT',
    entityType: 'payment',
    entityId: payment.id,
    summary: `Reversed ${payment.receiptNumber || payment.paymentNumber} (₹${payment.amount}) via ${revRef}`,
    reason: reason.trim(),
  });

  appendNotification(db, {
    customerId: payment.customerId,
    audience: 'customer',
    title: `Receipt ${payment.receiptNumber || payment.paymentNumber} Reversed`,
    titleHi: `रसीद ${payment.receiptNumber || payment.paymentNumber} रिवर्स की गई`,
    message: `A payment receipt was reversed and your ledger has been adjusted (${revRef}). Sign in securely to review.`,
    link: '/portal/receipts',
  });

  return db;
}

// Manually update an existing issued receipt & automatically post a traceable ADJ- delta to the ledger
export function updateReceiptManualAction(
  prev: AppDatabase,
  actor: AppUser,
  payload: {
    receiptId: string;
    amount: number;
    date: string;
    mode: PaymentRecord['mode'];
    reference: string;
    purpose: string;
    reason: string;
  }
): { db: AppDatabase; receipt: Receipt; delta: number; adjustmentNumber?: string } {
  if (!hasPermission(actor, 'manage_receipts') && !hasPermission(actor, 'verify_payments')) {
    throw new Error('Permission denied: only authorized Admin/Accounts staff can update receipts.');
  }
  if (!(payload.amount > 0)) throw new Error('Receipt amount must be greater than zero.');
  if (!payload.reason.trim()) throw new Error('A clear reason is required to manually update a receipt.');

  const db = cloneDb(prev);
  const receipt = db.receipts.find((r) => r.id === payload.receiptId);
  if (!receipt) throw new Error('Receipt not found.');
  if (receipt.status === 'reversed') {
    throw new Error('Reversed receipts cannot be edited. Record a new receipt instead.');
  }

  const payment = db.payments.find((p) => p.id === receipt.paymentId);
  const customer = db.customers.find((c) => c.id === receipt.customerId);
  if (!customer) throw new Error('Customer not found.');

  const now = new Date().toISOString();
  const oldAmount = Math.round(receipt.amount * 100) / 100;
  const newAmount = Math.round(payload.amount * 100) / 100;
  const delta = Math.round((newAmount - oldAmount) * 100) / 100;
  const cleanReason = payload.reason.trim();

  // Preserve original amount before first edit for audit transparency
  if (receipt.originalAmount === undefined && delta !== 0) {
    receipt.originalAmount = oldAmount;
  }

  // Update receipt details & recompute receipt's remainingBalance snapshot
  receipt.amount = newAmount;
  receipt.amountInWords = amountToIndianWords(newAmount);
  receipt.date = payload.date || receipt.date;
  receipt.mode = payload.mode;
  receipt.reference = payload.reference.trim();
  receipt.purpose = payload.purpose.trim() || receipt.purpose;
  receipt.remainingBalance = Math.round((receipt.previousBalance - newAmount) * 100) / 100;
  receipt.lastEditedAt = now;
  receipt.lastEditedBy = actor.displayName;
  receipt.lastEditedByRole = actor.role;
  receipt.editReason = cleanReason;

  // Keep linked payment record in sync so Payment History matches the receipt
  if (payment) {
    payment.amount = newAmount;
    payment.date = receipt.date;
    payment.mode = payload.mode;
    payment.reference = receipt.reference;
    payment.purpose = receipt.purpose;
  }

  let adjustmentNumber: string | undefined;

  // Automatically post a traceable ADJ- delta entry in the ledger if the amount changed!
  if (delta !== 0) {
    const isIncrease = delta > 0;
    const absDelta = Math.abs(delta);
    db.counters.adjustment += 1;
    adjustmentNumber = `ADJ-${db.counters.adjustment}`;

    const adj: Adjustment = {
      id: genId('adj'),
      adjustmentNumber,
      customerId: customer.id,
      relatedRef: receipt.receiptNumber,
      direction: isIncrease ? 'credit' : 'debit',
      amount: absDelta,
      reason: `Manual receipt update (${receipt.receiptNumber}: ₹${oldAmount.toLocaleString('en-IN')} → ₹${newAmount.toLocaleString('en-IN')}): ${cleanReason}`,
      status: 'approved',
      createdBy: actor.displayName,
      approvedBy: actor.displayName,
      approvedAt: now,
    };
    db.adjustments.unshift(adj);

    db.ledgerEntries.push({
      id: genId('led'),
      customerId: customer.id,
      transactionDate: receipt.date,
      postingDate: now,
      type: isIncrease ? 'adjustment_credit' : 'adjustment_debit',
      referenceType: 'ADJ',
      referenceNumber: adjustmentNumber,
      referenceId: adj.id,
      description: `Receipt ${receipt.receiptNumber} updated (${isIncrease ? 'additional credit' : 'credit reduced'})`,
      debit: isIncrease ? 0 : absDelta,
      credit: isIncrease ? absDelta : 0,
      runningBalance: 0,
      status: 'posted',
      reason: cleanReason,
      approvedBy: actor.displayName,
    });

    recomputeCustomerLedger(db, customer.id);
  }

  appendAudit(db, actor, {
    action: 'UPDATE_RECEIPT',
    entityType: 'receipt',
    entityId: receipt.id,
    summary:
      delta !== 0
        ? `Manually updated ${receipt.receiptNumber} (₹${oldAmount} → ₹${newAmount}) for ${customer.shopName}; ledger auto-adjusted via ${adjustmentNumber}`
        : `Updated metadata on ${receipt.receiptNumber} for ${customer.shopName}`,
    reason: cleanReason,
    before: { amount: oldAmount },
    after: { amount: newAmount, mode: receipt.mode, date: receipt.date, adjustmentNumber: adjustmentNumber || null },
  });

  if (delta !== 0) {
    appendNotification(db, {
      customerId: customer.id,
      audience: 'customer',
      title: `Receipt ${receipt.receiptNumber} Updated`,
      titleHi: `रसीद ${receipt.receiptNumber} अपडेट की गई`,
      message: `Receipt ${receipt.receiptNumber} has been revised and your ledger adjusted automatically. Sign in securely to view.`,
      messageHi: `रसीद ${receipt.receiptNumber} अपडेट की गई है और आपका लेज़र स्वतः समायोजित हो गया है। देखने के लिए लॉगिन करें।`,
      link: '/portal/receipts',
    });
  }

  return { db, receipt, delta, adjustmentNumber };
}

export function postAdjustmentAction(
  prev: AppDatabase,
  actor: AppUser,
  payload: {
    customerId: string;
    direction: 'debit' | 'credit';
    amount: number;
    reason: string;
    relatedRef?: string;
    date?: string;
  }
): AppDatabase {
  if (!hasPermission(actor, 'approve_adjustments')) throw new Error('Permission denied: cannot approve ledger adjustments.');
  if (!(payload.amount > 0)) throw new Error('Adjustment amount must be positive.');
  if (!payload.reason.trim()) throw new Error('Reason is mandatory for every ledger adjustment.');
  const db = cloneDb(prev);
  const customer = db.customers.find((c) => c.id === payload.customerId);
  if (!customer) throw new Error('Customer not found.');

  db.counters.adjustment += 1;
  const adjNo = `ADJ-${db.counters.adjustment}`;
  const now = new Date().toISOString();

  const adj: Adjustment = {
    id: genId('adj'),
    adjustmentNumber: adjNo,
    customerId: customer.id,
    relatedRef: payload.relatedRef?.trim(),
    direction: payload.direction,
    amount: Math.round(payload.amount * 100) / 100,
    reason: payload.reason.trim(),
    status: 'approved',
    createdBy: actor.displayName,
    approvedBy: actor.displayName,
    approvedAt: now,
  };
  db.adjustments.unshift(adj);

  db.ledgerEntries.push({
    id: genId('led'),
    customerId: customer.id,
    transactionDate: payload.date || todayISO(),
    postingDate: now,
    type: payload.direction === 'debit' ? 'adjustment_debit' : 'adjustment_credit',
    referenceType: 'ADJ',
    referenceNumber: adjNo,
    referenceId: adj.id,
    description: `Approved ${payload.direction === 'debit' ? 'Debit' : 'Credit'} Adjustment${payload.relatedRef ? ` (${payload.relatedRef})` : ''}`,
    debit: payload.direction === 'debit' ? adj.amount : 0,
    credit: payload.direction === 'credit' ? adj.amount : 0,
    runningBalance: 0,
    status: 'posted',
    reason: adj.reason,
    approvedBy: actor.displayName,
  });

  recomputeCustomerLedger(db, customer.id);

  appendAudit(db, actor, {
    action: 'APPROVE_ADJUSTMENT',
    entityType: 'adjustment',
    entityId: adj.id,
    summary: `Approved ${adjNo} (${payload.direction.toUpperCase()} ₹${adj.amount}) for ${customer.shopName}`,
    reason: adj.reason,
  });

  appendNotification(db, {
    customerId: customer.id,
    audience: 'customer',
    title: `Ledger Adjustment ${adjNo} Posted`,
    titleHi: `लेज़र समायोजन ${adjNo} पोस्ट हुआ`,
    message: `An approved adjustment entry has been posted to your ledger. Sign in securely to view your updated statement.`,
    link: '/portal/ledger',
  });

  return db;
}

export function createCustomerByAdminAction(
  prev: AppDatabase,
  actor: AppUser,
  payload: {
    shopName: string;
    ownerName: string;
    phone: string;
    whatsapp?: string;
    email?: string;
    billingAddress: string;
    gstin?: string;
    openingBalance: number;
    createLogin?: boolean;
    password?: string;
  }
): AppDatabase {
  if (!hasPermission(actor, 'manage_customers')) throw new Error('Permission denied.');
  const db = cloneDb(prev);
  db.counters.customer += 1;
  const code = `CUST-${db.counters.customer}`;
  const now = new Date().toISOString();
  const phone = normalizePhone(payload.phone);

  const customer: Customer = {
    id: genId('cust'),
    customerCode: code,
    shopName: payload.shopName.trim(),
    ownerName: payload.ownerName.trim(),
    phone,
    whatsapp: payload.whatsapp ? normalizePhone(payload.whatsapp) : phone,
    email: payload.email?.trim().toLowerCase() || '',
    billingAddress: payload.billingAddress.trim(),
    shippingAddress: payload.billingAddress.trim(),
    gstin: payload.gstin?.trim().toUpperCase() || '',
    status: 'active',
    openingBalance: payload.openingBalance || 0,
    currentBalance: payload.openingBalance || 0,
    createdAt: now,
    updatedAt: now,
  };
  db.customers.unshift(customer);

  if (payload.openingBalance > 0) {
    db.ledgerEntries.push({
      id: genId('led'),
      customerId: customer.id,
      transactionDate: todayISO(),
      postingDate: now,
      type: 'opening',
      referenceType: 'OPEN',
      referenceNumber: `OPEN-${code}`,
      description: 'Opening Balance brought forward',
      debit: payload.openingBalance,
      credit: 0,
      runningBalance: payload.openingBalance,
      status: 'posted',
      approvedBy: actor.displayName,
    });
  }

  if (payload.createLogin && payload.password) {
    db.users.push({
      uid: genId('u'),
      email: customer.email || `${phone}@customers.adarshhosiery.local`,
      phone,
      displayName: customer.ownerName,
      role: 'customer',
      customerId: customer.id,
      permissions: [],
      status: 'active',
      password: payload.password,
      createdAt: now,
    });
  }

  appendAudit(db, actor, {
    action: 'CREATE_CUSTOMER',
    entityType: 'customer',
    entityId: customer.id,
    summary: `Created customer ${code} — ${customer.shopName}`,
  });

  return db;
}

export function updateCustomerStatusAction(
  prev: AppDatabase,
  actor: AppUser,
  customerId: string,
  status: Customer['status']
): AppDatabase {
  if (!hasPermission(actor, 'manage_customers')) throw new Error('Permission denied.');
  const db = cloneDb(prev);
  const c = db.customers.find((x) => x.id === customerId);
  if (!c) throw new Error('Customer not found.');
  c.status = status;
  c.updatedAt = new Date().toISOString();

  const u = db.users.find((x) => x.customerId === customerId);
  if (u) u.status = status;

  appendAudit(db, actor, {
    action: 'UPDATE_CUSTOMER',
    entityType: 'customer',
    entityId: customerId,
    summary: `Updated ${c.customerCode} (${c.shopName}) status to ${status}`,
  });

  appendNotification(db, {
    customerId,
    audience: 'customer',
    title: status === 'active' ? 'Account Approved & Active' : `Account Status: ${status.replace('_', ' ').toUpperCase()}`,
    message:
      status === 'active'
        ? `Your wholesale account (${c.customerCode}) is now active. You can place orders and view your ledger.`
        : `Your account status has been updated by Admin. Contact ${db.settings.phone} for assistance.`,
    link: '/portal',
  });
  return db;
}

export function updateCustomerProfileAction(
  prev: AppDatabase,
  actor: AppUser,
  customerId: string,
  patch: Partial<Pick<Customer, 'ownerName' | 'phone' | 'whatsapp' | 'email' | 'billingAddress' | 'shippingAddress' | 'gstin'>>
): AppDatabase {
  if (actor.role === 'customer' && actor.customerId !== customerId) {
    throw new Error('Unauthorized: you can only edit your own profile.');
  }
  const db = cloneDb(prev);
  const c = db.customers.find((x) => x.id === customerId);
  if (!c) throw new Error('Customer not found.');
  Object.assign(c, patch, { updatedAt: new Date().toISOString() });
  if (actor.role === 'customer') {
    appendNotification(db, {
      audience: 'admin',
      title: `Customer Profile Updated`,
      message: `${c.shopName} (${c.customerCode}) updated their contact details.`,
      link: '/admin/customers',
    });
  }
  return db;
}

export function upsertProductAction(
  prev: AppDatabase,
  actor: AppUser,
  product: Omit<Product, 'createdAt' | 'updatedAt'> & { createdAt?: string; updatedAt?: string }
): AppDatabase {
  if (!hasPermission(actor, 'manage_products')) throw new Error('Permission denied.');
  const db = cloneDb(prev);
  const now = new Date().toISOString();
  const idx = db.products.findIndex((p) => p.id === product.id);
  const totalStock = product.variants.length > 0 ? product.variants.reduce((a, v) => a + v.stock, 0) : product.stock;
  const full: Product = {
    ...product,
    stock: totalStock,
    createdAt: product.createdAt || now,
    updatedAt: now,
  };
  if (idx >= 0) {
    db.products[idx] = full;
  } else {
    db.products.unshift(full);
  }
  appendAudit(db, actor, {
    action: idx >= 0 ? 'UPDATE_PRODUCT' : 'CREATE_PRODUCT',
    entityType: 'product',
    entityId: full.id,
    summary: `${idx >= 0 ? 'Updated' : 'Created'} product ${full.sku} — ${full.nameEn}`,
  });
  return db;
}

export function adjustStockAction(
  prev: AppDatabase,
  actor: AppUser,
  productId: string,
  variantId: string | undefined,
  newStock: number,
  reason: string
): AppDatabase {
  if (!hasPermission(actor, 'manage_inventory')) throw new Error('Permission denied.');
  const db = cloneDb(prev);
  const p = db.products.find((x) => x.id === productId);
  if (!p) throw new Error('Product not found.');
  const oldStock = variantId ? p.variants.find((v) => v.id === variantId)?.stock ?? 0 : p.stock;
  if (variantId) {
    const v = p.variants.find((vr) => vr.id === variantId);
    if (v) v.stock = Math.max(0, newStock);
    p.stock = p.variants.reduce((a, vr) => a + vr.stock, 0);
  } else {
    p.stock = Math.max(0, newStock);
  }
  p.updatedAt = new Date().toISOString();
  appendAudit(db, actor, {
    action: 'ADJUST_STOCK',
    entityType: 'product',
    entityId: productId,
    summary: `Stock updated for ${p.sku}: ${oldStock} → ${newStock}`,
    reason,
  });
  return db;
}

export function upsertCategoryAction(prev: AppDatabase, actor: AppUser, cat: Category): AppDatabase {
  if (!hasPermission(actor, 'manage_products')) throw new Error('Permission denied.');
  const db = cloneDb(prev);
  const idx = db.categories.findIndex((c) => c.id === cat.id);
  if (idx >= 0) db.categories[idx] = cat;
  else db.categories.push(cat);
  return db;
}

export function createTicketAction(
  prev: AppDatabase,
  actor: AppUser,
  payload: {
    customerId: string;
    category: SupportTicket['category'];
    subject: string;
    message: string;
    relatedRef?: string;
  }
): AppDatabase {
  const db = cloneDb(prev);
  const c = db.customers.find((x) => x.id === payload.customerId);
  if (!c) throw new Error('Customer not found.');
  db.counters.ticket += 1;
  const tkt: SupportTicket = {
    id: genId('tkt'),
    ticketNumber: `TKT-${db.counters.ticket}`,
    customerId: c.id,
    customerName: c.ownerName,
    shopName: c.shopName,
    category: payload.category,
    subject: payload.subject.trim(),
    message: payload.message.trim(),
    relatedRef: payload.relatedRef?.trim(),
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  db.supportTickets.unshift(tkt);
  appendNotification(db, {
    audience: 'admin',
    title: `Support Ticket ${tkt.ticketNumber}`,
    message: `${c.shopName}: ${tkt.subject}`,
    link: '/admin/customers',
  });
  return db;
}

export function resolveTicketAction(
  prev: AppDatabase,
  actor: AppUser,
  ticketId: string,
  status: SupportTicket['status'],
  resolution: string
): AppDatabase {
  const db = cloneDb(prev);
  const t = db.supportTickets.find((x) => x.id === ticketId);
  if (!t) throw new Error('Ticket not found.');
  t.status = status;
  t.resolution = resolution.trim();
  t.resolvedAt = new Date().toISOString();
  t.resolvedBy = actor.displayName;
  appendAudit(db, actor, {
    action: 'UPDATE_TICKET',
    entityType: 'ticket',
    entityId: ticketId,
    summary: `Updated ticket ${t.ticketNumber} to ${status}`,
    reason: resolution,
  });

  appendNotification(db, {
    customerId: t.customerId,
    audience: 'customer',
    title: `Support Ticket ${t.ticketNumber} — ${status.toUpperCase()}`,
    message: `Your support request "${t.subject}" has an update from Adarsh Hosiery. Sign in to view the response.`,
    link: '/portal/support',
  });
  return db;
}

export function upsertStaffAction(
  prev: AppDatabase,
  actor: AppUser,
  payload: {
    uid?: string;
    displayName: string;
    email: string;
    phone: string;
    role: Exclude<UserRole, 'customer'>;
    permissions: StaffPermission[];
    status: AppUser['status'];
    password?: string;
  }
): AppDatabase {
  if (!hasPermission(actor, 'manage_staff')) throw new Error('Only Owner can manage staff & permissions.');
  const db = cloneDb(prev);
  const existing = payload.uid ? db.users.find((x) => x.uid === payload.uid) : undefined;
  if (existing) {
    existing.displayName = payload.displayName;
    existing.email = payload.email.toLowerCase();
    existing.phone = normalizePhone(payload.phone);
    existing.role = payload.role;
    existing.permissions = payload.permissions;
    existing.status = payload.status;
    if (payload.password) existing.password = payload.password;
  } else {
    db.users.push({
      uid: payload.uid || genId('u'),
      displayName: payload.displayName,
      email: payload.email.toLowerCase(),
      phone: normalizePhone(payload.phone),
      role: payload.role,
      permissions: payload.permissions,
      status: payload.status,
      ...(payload.password ? { password: payload.password } : {}),
      createdAt: new Date().toISOString(),
    });
  }
  appendAudit(db, actor, {
    action: payload.uid ? 'UPDATE_STAFF' : 'CREATE_STAFF',
    entityType: 'staff',
    entityId: payload.uid || payload.email,
    summary: `${payload.uid ? 'Updated' : 'Added'} staff ${payload.displayName} (${payload.role})`,
  });
  return db;
}

export function updateSettingsAction(prev: AppDatabase, actor: AppUser, patch: Partial<BusinessSettings>): AppDatabase {
  if (!hasPermission(actor, 'manage_settings')) throw new Error('Only Owner/authorized Admin can update business settings.');
  const db = cloneDb(prev);
  db.settings = { ...db.settings, ...patch };
  appendAudit(db, actor, {
    action: 'UPDATE_SETTINGS',
    entityType: 'settings',
    entityId: 'business',
    summary: 'Updated business settings / branding configuration',
  });
  return db;
}
