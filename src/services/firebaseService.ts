// Firebase Live Backend Adapters (active when VITE_DATA_MODE=firebase and .env is configured)
// Real-time Firestore sync (onSnapshot) + batched writes + Firebase Auth + Storage.

import { httpsCallable } from 'firebase/functions';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { db, functions, storage } from '../config/firebase';
import { ROLE_DEFAULT_PERMISSIONS } from './dataEngine';
import type {
  AppDatabase,
  AppUser,
  BusinessSettings,
  Category,
  Counters,
  Customer,
  Product,
} from '../types';

export const PRIMARY_OWNER_EMAIL = 'adarshhosiery9777@gmail.com';

export async function callCloudFunction<TReq, TRes>(name: string, data: TReq): Promise<TRes> {
  if (!functions) {
    throw new Error('Firebase Functions not initialized. Check your .env configuration.');
  }
  const fn = httpsCallable<TReq, TRes>(functions, name);
  const res = await fn(data);
  return res.data;
}

export async function uploadBusinessAsset(file: File, folder: 'products' | 'branding' | 'receipts'): Promise<string> {
  if (!storage) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storageRef = ref(storage, `${folder}/${safeName}`);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}

// Strip undefined values & sensitive local-only fields before writing to Firestore
function sanitizeForFirestore<T>(obj: T): T {
  const clean = JSON.parse(JSON.stringify(obj)) as Record<string, unknown>;
  if ('password' in clean) delete clean.password;
  return clean as T;
}

export async function resolveOrCreateFirebaseUserProfile(
  fbUser: FirebaseUser
): Promise<{ user: AppUser; customer?: Customer | null } | null> {
  if (!db) return null;
  const userRef = doc(db, 'users', fbUser.uid);
  const snap = await getDoc(userRef);

  // Also read custom token claims if deployed via Admin SDK / Cloud Functions
  const tokenRes = await fbUser.getIdTokenResult();
  const claimRole = tokenRes.claims.role as AppUser['role'] | undefined;
  const claimCustomerId = tokenRes.claims.customerId as string | undefined;
  const emailLower = (fbUser.email || '').trim().toLowerCase();

  if (snap.exists()) {
    const data = snap.data() as Partial<AppUser>;
    const role = claimRole || data.role || 'customer';
    let resolvedCustomerId = claimCustomerId ?? data.customerId;
    let resolvedCustomer: Customer | null = null;

    if (role === 'customer') {
      if (resolvedCustomerId) {
        try {
          const cSnap = await getDoc(doc(db, 'customers', resolvedCustomerId));
          if (cSnap.exists()) {
            resolvedCustomer = { id: cSnap.id, ...(cSnap.data() as object) } as Customer;
          }
        } catch {
          // Will surface via subscription error handler
        }
      }
      // Fallback: if customer doc wasn't found by customerId, match by email (Admin may have added shop first!)
      if (!resolvedCustomer && emailLower) {
        try {
          const qSnap = await getDocs(query(collection(db, 'customers'), where('email', '==', emailLower)));
          if (!qSnap.empty) {
            const matched = qSnap.docs[0];
            resolvedCustomer = { id: matched.id, ...(matched.data() as object) } as Customer;
            resolvedCustomerId = matched.id;
            // Save linked customerId onto users/{uid} if permitted
            setDoc(userRef, { customerId: matched.id }, { merge: true }).catch(() => {});
          }
        } catch {
          // ignore if blocked by rules
        }
      }
    }

    const user: AppUser = {
      uid: fbUser.uid,
      email: fbUser.email || data.email || '',
      phone: data.phone || '',
      displayName: data.displayName || resolvedCustomer?.ownerName || fbUser.displayName || fbUser.email || 'User',
      role,
      customerId: resolvedCustomerId,
      permissions:
        Array.isArray(data.permissions) && data.permissions.length > 0
          ? data.permissions
          : ROLE_DEFAULT_PERMISSIONS[role] || [],
      status: data.status || 'active',
      createdAt: data.createdAt || new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    };
    return { user, customer: resolvedCustomer };
  }

  // Bootstrap Owner profile on first sign-in for primary owner email (or owner claim)
  if (emailLower === PRIMARY_OWNER_EMAIL || claimRole === 'owner') {
    const ownerProfile: AppUser = {
      uid: fbUser.uid,
      email: fbUser.email || PRIMARY_OWNER_EMAIL,
      phone: '9918069073',
      displayName: fbUser.displayName || 'Adarsh Hosiery Owner',
      role: 'owner',
      permissions: [...ROLE_DEFAULT_PERMISSIONS.owner],
      status: 'active',
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    };
    try {
      await setDoc(userRef, sanitizeForFirestore(ownerProfile));
    } catch {
      // If Firestore rules aren't published yet, still return profile in memory so owner can see setup state
    }
    return { user: ownerProfile };
  }

  return null;
}

export async function createFirestoreUserProfile(user: AppUser): Promise<void> {
  if (!db) return;
  await setDoc(doc(db, 'users', user.uid), sanitizeForFirestore(user));
}

export function subscribePublicCatalogue(callbacks: {
  onSettings: (s: BusinessSettings) => void;
  onCategories: (c: Category[]) => void;
  onProducts: (p: Product[]) => void;
  onCounters?: (c: Counters) => void;
  onError?: (err: Error) => void;
}): Unsubscribe[] {
  if (!db) return [];
  const unsubs: Unsubscribe[] = [];
  unsubs.push(
    onSnapshot(
      doc(db, 'settings', 'business'),
      (snap) => {
        if (snap.exists()) callbacks.onSettings(snap.data() as BusinessSettings);
      },
      (err) => callbacks.onError?.(err)
    )
  );
  unsubs.push(
    onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        if (!snap.empty) {
          callbacks.onCategories(snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) })) as Category[]);
        }
      },
      (err) => callbacks.onError?.(err)
    )
  );
  unsubs.push(
    onSnapshot(
      collection(db, 'products'),
      (snap) => {
        if (!snap.empty) {
          callbacks.onProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) })) as Product[]);
        }
      },
      (err) => callbacks.onError?.(err)
    )
  );
  if (callbacks.onCounters) {
    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'counters'),
        (snap) => {
          if (snap.exists()) callbacks.onCounters?.(snap.data() as Counters);
        },
        () => {
          // ignore if restricted
        }
      )
    );
  }
  return unsubs;
}

export function subscribeScopedCollections(
  user: AppUser,
  onPatch: (patch: Partial<AppDatabase>) => void,
  onError?: (err: Error) => void
): Unsubscribe[] {
  if (!db) return [];
  const unsubs: Unsubscribe[] = [];
  const errHandler = (err: Error) => onError?.(err);

  if (user.role === 'customer' && user.customerId) {
    const cid = user.customerId;
    unsubs.push(
      onSnapshot(
        doc(db, 'customers', cid),
        (snap) => {
          if (snap.exists()) {
            onPatch({ customers: [{ id: snap.id, ...(snap.data() as object) } as Customer] });
          }
        },
        errHandler
      )
    );
    const scopedCols: (keyof AppDatabase)[] = [
      'orders',
      'invoices',
      'payments',
      'receipts',
      'ledgerEntries',
      'adjustments',
      'supportTickets',
      'notifications',
    ];
    for (const colName of scopedCols) {
      unsubs.push(
        onSnapshot(
          query(collection(db, colName), where('customerId', '==', cid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }));
            onPatch({ [colName]: list } as Partial<AppDatabase>);
          },
          errHandler
        )
      );
    }
    return unsubs;
  }

  // Staff/Admin/Owner: subscribe strictly to collections permitted by their role!
  const canReadFinance = ['owner', 'admin', 'accounts'].includes(user.role);
  const canReadOrders = ['owner', 'admin', 'orders'].includes(user.role);
  const canReadAdmin = ['owner', 'admin'].includes(user.role);

  const staffCols: (keyof AppDatabase)[] = ['notifications'];
  if (canReadFinance) {
    staffCols.push('customers', 'invoices', 'payments', 'receipts', 'ledgerEntries', 'adjustments');
  }
  if (canReadOrders) {
    staffCols.push('orders');
  }
  if (canReadAdmin) {
    staffCols.push('supportTickets', 'auditLogs');
  }

  for (const colName of staffCols) {
    unsubs.push(
      onSnapshot(
        collection(db, colName),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }));
          onPatch({ [colName]: list } as Partial<AppDatabase>);
        },
        errHandler
      )
    );
  }

  if (user.role === 'owner' || user.role === 'admin') {
    unsubs.push(
      onSnapshot(
        collection(db, 'users'),
        (snap) => {
          const list = snap.docs.map((d) => ({ uid: d.id, ...(d.data() as object) })) as AppUser[];
          onPatch({ users: list });
        },
        errHandler
      )
    );
  }

  return unsubs;
}

// Seed real shop settings + initial catalogue into empty Firestore project ONCE (NO demo user accounts!)
export async function seedCatalogueToFirestoreIfEmpty(seed: {
  settings: BusinessSettings;
  categories: Category[];
  products: Product[];
  counters: Counters;
}): Promise<boolean> {
  if (!db) return false;
  const settingsSnap = await getDoc(doc(db, 'settings', 'business'));
  const catsSnap = await getDocs(collection(db, 'categories'));
  if (settingsSnap.exists() && !catsSnap.empty) return false;

  const batch = writeBatch(db);
  if (!settingsSnap.exists()) {
    batch.set(doc(db, 'settings', 'business'), sanitizeForFirestore(seed.settings));
  }
  const counterSnap = await getDoc(doc(db, 'settings', 'counters'));
  if (!counterSnap.exists()) {
    batch.set(doc(db, 'settings', 'counters'), {
      customer: 1000,
      order: 1000,
      invoice: 1000,
      payment: 1000,
      receipt: 1000,
      adjustment: 1000,
      ticket: 1000,
    });
  }
  if (catsSnap.empty) {
    for (const c of seed.categories) {
      batch.set(doc(db, 'categories', c.id), sanitizeForFirestore(c));
    }
    for (const p of seed.products) {
      batch.set(doc(db, 'products', p.id), sanitizeForFirestore(p));
    }
  }
  await batch.commit();
  return true;
}

type IdKey = 'id' | 'uid';

export async function persistDbDiffToFirestore(prev: AppDatabase, next: AppDatabase): Promise<void> {
  if (!db) return;
  const batch = writeBatch(db);
  let ops = 0;

  if (JSON.stringify(prev.settings) !== JSON.stringify(next.settings)) {
    batch.set(doc(db, 'settings', 'business'), sanitizeForFirestore(next.settings));
    ops++;
  }
  if (JSON.stringify(prev.counters) !== JSON.stringify(next.counters)) {
    batch.set(doc(db, 'settings', 'counters'), sanitizeForFirestore(next.counters));
    ops++;
  }

  const colDefs: { key: keyof AppDatabase; idKey: IdKey }[] = [
    { key: 'users', idKey: 'uid' },
    { key: 'customers', idKey: 'id' },
    { key: 'categories', idKey: 'id' },
    { key: 'products', idKey: 'id' },
    { key: 'orders', idKey: 'id' },
    { key: 'invoices', idKey: 'id' },
    { key: 'payments', idKey: 'id' },
    { key: 'receipts', idKey: 'id' },
    { key: 'ledgerEntries', idKey: 'id' },
    { key: 'adjustments', idKey: 'id' },
    { key: 'supportTickets', idKey: 'id' },
    { key: 'notifications', idKey: 'id' },
    { key: 'auditLogs', idKey: 'id' },
  ];

  for (const def of colDefs) {
    const prevArr = (prev[def.key] as unknown as Record<string, unknown>[]) || [];
    const nextArr = (next[def.key] as unknown as Record<string, unknown>[]) || [];
    const prevMap = new Map<string, string>();
    for (const item of prevArr) {
      const id = String(item[def.idKey] || '');
      if (id) prevMap.set(id, JSON.stringify(item));
    }
    for (const item of nextArr) {
      const id = String(item[def.idKey] || '');
      if (!id) continue;
      const serialized = JSON.stringify(item);
      if (prevMap.get(id) !== serialized) {
        batch.set(doc(db, String(def.key), id), sanitizeForFirestore(item));
        ops++;
      }
    }
  }

  if (ops > 0) {
    await batch.commit();
  }
}
