import * as admin from 'firebase-admin';
import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';

admin.initializeApp();
const db = admin.firestore();

const REGION = 'asia-south1';

type Role = 'owner' | 'admin' | 'accounts' | 'orders' | 'customer';

function requireAuth(req: CallableRequest) {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Authentication required.');
  return req.auth;
}

function requireRole(req: CallableRequest, allowed: Role[]) {
  const auth = requireAuth(req);
  const role = auth.token.role as Role | undefined;
  if (!role || !allowed.includes(role)) {
    throw new HttpsError('permission-denied', `Requires one of roles: ${allowed.join(', ')}`);
  }
  return auth;
}

async function nextSequence(tx: FirebaseFirestore.Transaction, counterName: string, start = 1000): Promise<number> {
  const ref = db.collection('counters').doc(counterName);
  const snap = await tx.get(ref);
  const current = snap.exists ? (snap.data()?.seq as number) : start;
  const next = current + 1;
  tx.set(ref, { seq: next }, { merge: true });
  return next;
}

function writeAuditTx(
  tx: FirebaseFirestore.Transaction,
  auth: NonNullable<CallableRequest['auth']>,
  payload: { action: string; entityType: string; entityId: string; summary: string; reason?: string; after?: Record<string, unknown> }
) {
  const ref = db.collection('auditLogs').doc();
  tx.set(ref, {
    actorUid: auth.uid,
    actorName: (auth.token.name as string) || auth.token.email || auth.uid,
    actorRole: auth.token.role,
    timestamp: new Date().toISOString(),
    ...payload,
  });
}

// 1. Atomic Payment Verification -> Sequential REC-XXXX -> Ledger Credit -> Customer Balance Update -> Receipt Doc
export const verifyPayment = onCall({ region: REGION }, async (req) => {
  const auth = requireRole(req, ['owner', 'admin', 'accounts']);
  const { paymentId } = req.data as { paymentId: string };
  if (!paymentId) throw new HttpsError('invalid-argument', 'paymentId is required.');

  return db.runTransaction(async (tx) => {
    const payRef = db.collection('payments').doc(paymentId);
    const paySnap = await tx.get(payRef);
    if (!paySnap.exists) throw new HttpsError('not-found', 'Payment record not found.');
    const pay = paySnap.data()!;
    if (pay.status !== 'pending') {
      throw new HttpsError('failed-precondition', `Only pending payments can be verified (current: ${pay.status}).`);
    }

    const custRef = db.collection('customers').doc(pay.customerId);
    const custSnap = await tx.get(custRef);
    if (!custSnap.exists) throw new HttpsError('not-found', 'Customer not found.');
    const cust = custSnap.data()!;

    const settingsSnap = await tx.get(db.collection('settings').doc('business'));
    const biz = settingsSnap.data() || {};

    const recSeq = await nextSequence(tx, 'receipt', 1010);
    const receiptNumber = `REC-${recSeq}`;
    const receiptRef = db.collection('receipts').doc();
    const now = new Date().toISOString();

    const prevBal = Number(cust.currentBalance || 0);
    const amount = Number(pay.amount || 0);
    const remainingBal = Math.round((prevBal - amount) * 100) / 100;

    // Update customer balance atomically
    tx.update(custRef, { currentBalance: remainingBal, updatedAt: now });

    // Create immutable ledger CREDIT entry
    const ledgerRef = db.collection('ledgerEntries').doc();
    tx.set(ledgerRef, {
      customerId: pay.customerId,
      transactionDate: pay.date,
      postingDate: now,
      type: 'payment_credit',
      referenceType: 'REC',
      referenceNumber: receiptNumber,
      referenceId: receiptRef.id,
      description: `Verified Payment Received (${String(pay.mode).toUpperCase()}${pay.reference ? ` • ${pay.reference}` : ''})`,
      debit: 0,
      credit: amount,
      runningBalance: remainingBal,
      status: 'posted',
      approvedBy: auth.token.name || auth.token.email || auth.uid,
    });

    // Freeze receipt snapshot
    tx.set(receiptRef, {
      receiptNumber,
      paymentId,
      customerId: pay.customerId,
      amount,
      date: pay.date,
      mode: pay.mode,
      reference: pay.reference || '',
      purpose: pay.purpose || 'Against Account Balance',
      previousBalance: prevBal,
      remainingBalance: remainingBal,
      businessSnapshot: {
        brandName: biz.brandName || 'Adarsh Hosiery',
        address: biz.address || '',
        phone: biz.phone || '',
        whatsapp: biz.whatsapp || '',
        email: biz.email || '',
        gstin: biz.gstin || '',
        receiptFooter: biz.receiptFooter || '',
        authorizedSignatory: biz.authorizedSignatory || 'Authorized Signatory',
      },
      customerSnapshot: {
        customerCode: cust.customerCode,
        shopName: cust.shopName,
        ownerName: cust.ownerName,
        phone: cust.phone,
        address: cust.billingAddress || '',
        gstin: cust.gstin || '',
      },
      status: 'issued',
      issuedBy: auth.token.name || auth.token.email || auth.uid,
      issuedByRole: auth.token.role,
      issuedAt: now,
    });

    // Update payment status
    tx.update(payRef, {
      status: 'verified',
      receiptId: receiptRef.id,
      receiptNumber,
      verifiedBy: auth.token.name || auth.token.email || auth.uid,
      verifiedAt: now,
    });

    // Notification (never exposes sensitive balance in message text!)
    const ntfRef = db.collection('notifications').doc();
    tx.set(ntfRef, {
      customerId: pay.customerId,
      audience: 'customer',
      title: `Receipt ${receiptNumber} Ready`,
      message: `Your payment receipt ${receiptNumber} is now available. Log in securely to view or download PDF.`,
      link: '/portal/receipts',
      readBy: [],
      createdAt: now,
    });

    writeAuditTx(tx, auth, {
      action: 'VERIFY_PAYMENT',
      entityType: 'payment',
      entityId: paymentId,
      summary: `Verified ${pay.paymentNumber} and generated ${receiptNumber}`,
      after: { receiptNumber, prevBal, remainingBal },
    });

    return { receiptId: receiptRef.id, receiptNumber, remainingBalance: remainingBal };
  });
});

// 2. Atomic Sale Invoice Posting -> INV-XXXX -> Ledger Debit -> Balance Update
export const postInvoice = onCall({ region: REGION }, async (req) => {
  const auth = requireRole(req, ['owner', 'admin', 'accounts']);
  const { customerId, orderId, items, notes, transactionDate } = req.data as {
    customerId: string;
    orderId?: string;
    items: { lineSubtotal: number; lineTax: number; lineTotal: number }[];
    notes?: string;
    transactionDate?: string;
  };
  if (!customerId || !items?.length) throw new HttpsError('invalid-argument', 'customerId and items are required.');

  return db.runTransaction(async (tx) => {
    const custRef = db.collection('customers').doc(customerId);
    const custSnap = await tx.get(custRef);
    if (!custSnap.exists) throw new HttpsError('not-found', 'Customer not found.');
    const cust = custSnap.data()!;

    const subtotal = Math.round(items.reduce((a, b) => a + Number(b.lineSubtotal || 0), 0) * 100) / 100;
    const taxTotal = Math.round(items.reduce((a, b) => a + Number(b.lineTax || 0), 0) * 100) / 100;
    const total = Math.round((subtotal + taxTotal) * 100) / 100;

    const invSeq = await nextSequence(tx, 'invoice', 1000);
    const invoiceNumber = `INV-${invSeq}`;
    const invRef = db.collection('invoices').doc();
    const now = new Date().toISOString();
    const nextBal = Math.round((Number(cust.currentBalance || 0) + total) * 100) / 100;

    tx.set(invRef, {
      invoiceNumber,
      customerId,
      orderId: orderId || null,
      items,
      subtotal,
      taxTotal,
      total,
      gstApplied: taxTotal > 0,
      notes: notes || '',
      status: 'posted',
      postedBy: auth.token.name || auth.token.email || auth.uid,
      postedAt: now,
    });

    tx.set(db.collection('ledgerEntries').doc(), {
      customerId,
      transactionDate: transactionDate || now.slice(0, 10),
      postingDate: now,
      type: 'sale_invoice',
      referenceType: 'INV',
      referenceNumber: invoiceNumber,
      referenceId: invRef.id,
      description: `Wholesale Sale Invoice ${invoiceNumber}`,
      debit: total,
      credit: 0,
      runningBalance: nextBal,
      status: 'posted',
      approvedBy: auth.token.name || auth.token.email || auth.uid,
    });

    tx.update(custRef, { currentBalance: nextBal, updatedAt: now });

    writeAuditTx(tx, auth, {
      action: 'POST_INVOICE',
      entityType: 'invoice',
      entityId: invRef.id,
      summary: `Posted ${invoiceNumber} (Rs. ${total})`,
    });

    return { invoiceId: invRef.id, invoiceNumber, currentBalance: nextBal };
  });
});

// 3. Reversal preserving original receipt & creating linked REV- debit
export const reversePayment = onCall({ region: REGION }, async (req) => {
  const auth = requireRole(req, ['owner', 'admin', 'accounts']);
  const { paymentId, reason } = req.data as { paymentId: string; reason: string };
  if (!paymentId || !reason?.trim()) throw new HttpsError('invalid-argument', 'paymentId and reason are required.');

  return db.runTransaction(async (tx) => {
    const payRef = db.collection('payments').doc(paymentId);
    const paySnap = await tx.get(payRef);
    if (!paySnap.exists) throw new HttpsError('not-found', 'Payment not found.');
    const pay = paySnap.data()!;
    if (pay.status !== 'verified') throw new HttpsError('failed-precondition', 'Only verified payments can be reversed.');

    const custRef = db.collection('customers').doc(pay.customerId);
    const custSnap = await tx.get(custRef);
    const cust = custSnap.data()!;
    const revSeq = await nextSequence(tx, 'adjustment', 1000);
    const revRefNo = `REV-${revSeq}`;
    const now = new Date().toISOString();
    const nextBal = Math.round((Number(cust.currentBalance || 0) + Number(pay.amount || 0)) * 100) / 100;

    tx.update(payRef, { status: 'reversed', reversalReason: reason.trim() });
    if (pay.receiptId) {
      tx.update(db.collection('receipts').doc(pay.receiptId), { status: 'reversed', reversedReason: reason.trim() });
    }
    tx.update(custRef, { currentBalance: nextBal, updatedAt: now });
    tx.set(db.collection('ledgerEntries').doc(), {
      customerId: pay.customerId,
      transactionDate: now.slice(0, 10),
      postingDate: now,
      type: 'reversal_debit',
      referenceType: 'REV',
      referenceNumber: revRefNo,
      referenceId: paymentId,
      description: `Reversal of ${pay.receiptNumber || pay.paymentNumber}`,
      debit: Number(pay.amount || 0),
      credit: 0,
      runningBalance: nextBal,
      status: 'posted',
      reason: reason.trim(),
      approvedBy: auth.token.name || auth.token.email || auth.uid,
    });

    writeAuditTx(tx, auth, {
      action: 'REVERSE_PAYMENT',
      entityType: 'payment',
      entityId: paymentId,
      summary: `Reversed ${pay.receiptNumber || pay.paymentNumber} via ${revRefNo}`,
      reason: reason.trim(),
    });

    return { reversalNumber: revRefNo, currentBalance: nextBal };
  });
});

// 4. Manual Receipt Update -> Auto-adjust Customer Ledger via traceable ADJ- entry
export const updateReceiptManual = onCall({ region: REGION }, async (req) => {
  const auth = requireRole(req, ['owner', 'admin', 'accounts']);
  const { receiptId, amount, date, mode, reference, purpose, reason } = req.data as {
    receiptId: string;
    amount: number;
    date?: string;
    mode?: string;
    reference?: string;
    purpose?: string;
    reason: string;
  };
  if (!receiptId || !(amount > 0) || !reason?.trim()) {
    throw new HttpsError('invalid-argument', 'receiptId, positive amount, and reason are required.');
  }

  return db.runTransaction(async (tx) => {
    const recRef = db.collection('receipts').doc(receiptId);
    const recSnap = await tx.get(recRef);
    if (!recSnap.exists) throw new HttpsError('not-found', 'Receipt not found.');
    const rec = recSnap.data()!;
    if (rec.status === 'reversed') {
      throw new HttpsError('failed-precondition', 'Reversed receipts cannot be edited.');
    }

    const custRef = db.collection('customers').doc(rec.customerId);
    const custSnap = await tx.get(custRef);
    if (!custSnap.exists) throw new HttpsError('not-found', 'Customer not found.');
    const cust = custSnap.data()!;

    const oldAmount = Math.round(Number(rec.amount || 0) * 100) / 100;
    const newAmount = Math.round(Number(amount) * 100) / 100;
    const delta = Math.round((newAmount - oldAmount) * 100) / 100;
    const now = new Date().toISOString();
    const nextDate = date || rec.date || now.slice(0, 10);
    const cleanReason = reason.trim();
    const editor = auth.token.name || auth.token.email || auth.uid;

    let adjustmentNumber: string | null = null;
    let nextBal = Number(cust.currentBalance || 0);

    if (delta !== 0) {
      const isIncrease = delta > 0;
      const absDelta = Math.abs(delta);
      const adjSeq = await nextSequence(tx, 'adjustment', 1000);
      adjustmentNumber = `ADJ-${adjSeq}`;
      nextBal = Math.round((nextBal - delta) * 100) / 100;

      const adjRef = db.collection('adjustments').doc();
      tx.set(adjRef, {
        adjustmentNumber,
        customerId: rec.customerId,
        relatedRef: rec.receiptNumber,
        direction: isIncrease ? 'credit' : 'debit',
        amount: absDelta,
        reason: `Manual receipt update (${rec.receiptNumber}): ${cleanReason}`,
        status: 'approved',
        createdBy: editor,
        approvedBy: editor,
        approvedAt: now,
      });

      tx.set(db.collection('ledgerEntries').doc(), {
        customerId: rec.customerId,
        transactionDate: nextDate,
        postingDate: now,
        type: isIncrease ? 'adjustment_credit' : 'adjustment_debit',
        referenceType: 'ADJ',
        referenceNumber: adjustmentNumber,
        referenceId: adjRef.id,
        description: `Receipt ${rec.receiptNumber} updated (${isIncrease ? 'additional credit' : 'credit reduced'})`,
        debit: isIncrease ? 0 : absDelta,
        credit: isIncrease ? absDelta : 0,
        runningBalance: nextBal,
        status: 'posted',
        reason: cleanReason,
        approvedBy: editor,
      });

      tx.update(custRef, { currentBalance: nextBal, updatedAt: now });
    }

    tx.update(recRef, {
      amount: newAmount,
      date: nextDate,
      mode: mode || rec.mode,
      reference: reference !== undefined ? reference.trim() : rec.reference,
      purpose: purpose !== undefined ? purpose.trim() : rec.purpose,
      remainingBalance: Math.round((Number(rec.previousBalance || 0) - newAmount) * 100) / 100,
      ...(rec.originalAmount === undefined && delta !== 0 ? { originalAmount: oldAmount } : {}),
      lastEditedAt: now,
      lastEditedBy: editor,
      lastEditedByRole: auth.token.role,
      editReason: cleanReason,
    });

    if (rec.paymentId) {
      tx.update(db.collection('payments').doc(rec.paymentId), {
        amount: newAmount,
        date: nextDate,
        mode: mode || rec.mode,
        reference: reference !== undefined ? reference.trim() : rec.reference,
        purpose: purpose !== undefined ? purpose.trim() : rec.purpose,
      });
    }

    writeAuditTx(tx, auth, {
      action: 'UPDATE_RECEIPT',
      entityType: 'receipt',
      entityId: receiptId,
      summary: `Updated ${rec.receiptNumber} (Rs. ${oldAmount} -> Rs. ${newAmount})${adjustmentNumber ? ` via ${adjustmentNumber}` : ''}`,
      reason: cleanReason,
      after: { oldAmount, newAmount, adjustmentNumber },
    });

    return { receiptNumber: rec.receiptNumber, delta, adjustmentNumber, currentBalance: nextBal };
  });
});

// 5. Provision Custom Claims for RBAC (Owner only)
export const setUserRoleClaims = onCall({ region: REGION }, async (req) => {
  requireRole(req, ['owner']);
  const { uid, role, customerId } = req.data as { uid: string; role: Role; customerId?: string };
  if (!uid || !role) throw new HttpsError('invalid-argument', 'uid and role are required.');
  await admin.auth().setCustomUserClaims(uid, { role, customerId: customerId || null });
  return { ok: true };
});
