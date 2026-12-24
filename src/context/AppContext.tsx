import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, DATA_MODE, db as firestoreDb } from '../config/firebase';
import { createSeedDatabase } from '../data/seedData';
import { getTranslations } from '../i18n/translations';
import {
  adjustStockAction,
  createCustomerByAdminAction,
  createOrderAction,
  createTicketAction,
  hasPermission,
  isStaffRole,
  markPaymentFailedAction,
  postAdjustmentAction,
  postInvoiceAction,
  recordPaymentAction,
  registerCustomerAction,
  resolveTicketAction,
  reversePaymentAction,
  updateReceiptManualAction,
  updateCustomerProfileAction,
  updateCustomerStatusAction,
  updateOrderStatusAction,
  updateSettingsAction,
  upsertCategoryAction,
  upsertProductAction,
  upsertStaffAction,
  verifyPaymentAction,
} from '../services/dataEngine';
import {
  createFirestoreUserProfile,
  persistDbDiffToFirestore,
  PRIMARY_OWNER_EMAIL,
  resolveOrCreateFirebaseUserProfile,
  seedCatalogueToFirestoreIfEmpty,
  subscribePublicCatalogue,
  subscribeScopedCollections,
} from '../services/firebaseService';
import type {
  AppDatabase,
  AppUser,
  BusinessSettings,
  CartItem,
  Category,
  Customer,
  DeliveryMethod,
  Language,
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
import { genId, normalizePhone } from '../utils/format';

const DB_KEY = 'adarsh_hosiery_db_v3';
const USER_KEY = 'adarsh_hosiery_user_v1';
const CART_KEY = 'adarsh_hosiery_cart_v1';
const RECENT_KEY = 'adarsh_hosiery_recent_v1';
const LANG_KEY = 'adarsh_hosiery_lang_v1';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  dataMode: 'firebase' | 'demo';
  db: AppDatabase;
  user: AppUser | null;
  currentCustomer: Customer | null;
  portalLoading: boolean;
  syncError: string | null;
  lang: Language;
  t: ReturnType<typeof getTranslations>;
  setLang: (lang: Language) => void;
  cart: CartItem[];
  cartCount: number;
  recentlyViewed: string[];
  toasts: ToastItem[];
  notify: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  can: (perm: StaffPermission) => boolean;
  isStaff: boolean;

  // Auth
  login: (identifier: string, password: string, options?: { staffOnly?: boolean }) => Promise<AppUser>;
  registerCustomer: (payload: Parameters<typeof registerCustomerAction>[1]) => Promise<{ user: AppUser; customer: Customer }>;
  resetPassword: (emailOrPhone: string) => Promise<string>;
  logout: () => Promise<void>;

  // Cart & Discovery
  addToCart: (productId: string, variantId: string | undefined, qty: number) => void;
  updateCartQty: (productId: string, variantId: string | undefined, qty: number) => void;
  removeFromCart: (productId: string, variantId: string | undefined) => void;
  clearCart: () => void;
  reorderFromOrder: (order: Order) => void;
  trackViewed: (productId: string) => void;

  // Customer / Orders / Support
  placeOrder: (payload: {
    deliveryMethod: DeliveryMethod;
    shippingAddress?: string;
    paymentMethod: PaymentMethod;
    paymentRef?: string;
    orderNotes?: string;
  }) => Order;
  updateMyProfile: (
    patch: Partial<Pick<Customer, 'ownerName' | 'phone' | 'whatsapp' | 'email' | 'billingAddress' | 'shippingAddress' | 'gstin'>>
  ) => void;
  submitTicket: (payload: {
    category: SupportTicket['category'];
    subject: string;
    message: string;
    relatedRef?: string;
  }) => void;
  markNotificationsRead: (ids: string[]) => void;

  // Admin / Financial Actions
  postInvoice: (payload: {
    customerId: string;
    orderId?: string;
    items: OrderItem[];
    notes?: string;
    transactionDate?: string;
    deductStock?: boolean;
  }) => void;
  updateOrderStatus: (payload: {
    orderId: string;
    nextStatus: OrderStatus;
    note?: string;
    cancelReason?: string;
    autoPostInvoice?: boolean;
  }) => void;
  recordPayment: (payload: {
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
  }) => Receipt | undefined;
  verifyPayment: (paymentId: string) => Receipt;
  markPaymentFailed: (paymentId: string, reason: string) => void;
  reversePayment: (paymentId: string, reason: string) => void;
  updateReceiptManual: (payload: {
    receiptId: string;
    amount: number;
    date: string;
    mode: PaymentRecord['mode'];
    reference: string;
    purpose: string;
    reason: string;
  }) => { receipt: Receipt; delta: number; adjustmentNumber?: string };
  postAdjustment: (payload: {
    customerId: string;
    direction: 'debit' | 'credit';
    amount: number;
    reason: string;
    relatedRef?: string;
    date?: string;
  }) => void;
  createCustomerByAdmin: (payload: Parameters<typeof createCustomerByAdminAction>[2]) => void;
  updateCustomerStatus: (customerId: string, status: Customer['status']) => void;
  upsertProduct: (product: Omit<Product, 'createdAt' | 'updatedAt'> & { createdAt?: string; updatedAt?: string }) => void;
  adjustStock: (productId: string, variantId: string | undefined, newStock: number, reason: string) => void;
  upsertCategory: (cat: Category) => void;
  resolveTicket: (ticketId: string, status: SupportTicket['status'], resolution: string) => void;
  upsertStaff: (payload: {
    uid?: string;
    displayName: string;
    email: string;
    phone: string;
    role: Exclude<UserRole, 'customer'>;
    permissions: StaffPermission[];
    status: AppUser['status'];
    password?: string;
  }) => void;
  updateSettings: (patch: Partial<BusinessSettings>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialDb(): AppDatabase {
  const seed = createSeedDatabase();
  if (DATA_MODE === 'firebase') {
    // Live Firebase mode: start with ZERO fake customers/orders/receipts/demo users!
    // Only real shop branding & starter catalogue until Firestore streams in live docs.
    return {
      settings: seed.settings,
      counters: {
        customer: 1000,
        order: 1000,
        invoice: 1000,
        payment: 1000,
        receipt: 1000,
        adjustment: 1000,
        ticket: 1000,
      },
      users: [],
      customers: [],
      categories: seed.categories,
      products: seed.products,
      orders: [],
      invoices: [],
      payments: [],
      receipts: [],
      ledgerEntries: [],
      adjustments: [],
      supportTickets: [],
      notifications: [],
      auditLogs: [],
    };
  }
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDatabase;
      if (parsed && parsed.settings && Array.isArray(parsed.products)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return seed;
}

function mapFirebaseAuthError(err: unknown, staffOnly?: boolean): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return staffOnly
      ? 'Invalid staff email or password. Contact the Owner if you need access.'
      : 'Invalid email or password. Please check your credentials and try again.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters long.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed attempts. Please wait a few minutes and try again.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  return err instanceof Error ? err.message : 'Authentication failed.';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase>(() => loadInitialDb());
  const dbRef = useRef<AppDatabase>(db);
  dbRef.current = db;

  const [user, setUser] = useState<AppUser | null>(() => {
    if (DATA_MODE === 'firebase') return null; // Resolved by Firebase onAuthStateChanged
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as AppUser) : null;
    } catch {
      return null;
    }
  });
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'hi' ? 'hi' : 'en';
  });
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [portalLoading, setPortalLoading] = useState<boolean>(DATA_MODE === 'firebase');
  const [syncError, setSyncError] = useState<string | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifHydratedRef = useRef<boolean>(false);

  const notify = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    localStorage.setItem(LANG_KEY, next);
  }, []);

  // Commit state locally AND persist changed docs to Firestore when in live mode
  const commitDb = useCallback(
    (updater: AppDatabase | ((prev: AppDatabase) => AppDatabase)) => {
      const prev = dbRef.current;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      dbRef.current = next;
      setDb(next);
      if (DATA_MODE === 'firebase') {
        persistDbDiffToFirestore(prev, next).catch((err) => {
          console.error('Firestore write failed:', err);
          notify(
            err instanceof Error
              ? `Database sync error: ${err.message}`
              : 'Could not sync changes to Firestore. Check Firestore Rules.',
            'error'
          );
        });
      }
    },
    [notify]
  );

  // Local persistence ONLY when in non-firebase preview mode
  useEffect(() => {
    if (DATA_MODE === 'firebase') return;
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch {
      // storage quota warning ignored
    }
  }, [db]);

  useEffect(() => {
    if (DATA_MODE === 'firebase') return;
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  }, [user]);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentlyViewed));
  }, [recentlyViewed]);

  // Live Firebase: subscribe to public catalogue (settings, categories, products, counters)
  useEffect(() => {
    if (DATA_MODE !== 'firebase') return;
    const unsubs = subscribePublicCatalogue({
      onSettings: (settings) => setDb((prev) => ({ ...prev, settings })),
      onCategories: (categories) => setDb((prev) => ({ ...prev, categories })),
      onProducts: (products) => setDb((prev) => ({ ...prev, products })),
      onCounters: (counters) => setDb((prev) => ({ ...prev, counters })),
    });
    return () => unsubs.forEach((u) => u());
  }, []);

  // Live Firebase: restore Auth session & subscribe to role-scoped collections
  useEffect(() => {
    if (DATA_MODE !== 'firebase' || !auth) return;
    let dataUnsubs: (() => void)[] = [];
    const authUnsub = onAuthStateChanged(auth, async (fbUser) => {
      dataUnsubs.forEach((u) => u());
      dataUnsubs = [];
      if (!fbUser) {
        setUser(null);
        setPortalLoading(false);
        setSyncError(null);
        setDb((prev) => ({
          ...prev,
          users: [],
          customers: [],
          orders: [],
          invoices: [],
          payments: [],
          receipts: [],
          ledgerEntries: [],
          adjustments: [],
          supportTickets: [],
          notifications: [],
          auditLogs: [],
        }));
        return;
      }
      try {
        setPortalLoading(true);
        setSyncError(null);
        const resolved = await resolveOrCreateFirebaseUserProfile(fbUser);
        if (!resolved || resolved.user.status === 'suspended' || resolved.user.status === 'pending_approval') {
          setUser(null);
          setPortalLoading(false);
          return;
        }
        const { user: profile, customer: matchedCustomer } = resolved;
        if (matchedCustomer) {
          setDb((prev) => ({
            ...prev,
            customers: [matchedCustomer, ...prev.customers.filter((c) => c.id !== matchedCustomer.id)],
          }));
        }
        setUser(profile);
        setPortalLoading(false);
        if (profile.role === 'owner') {
          // One-time catalogue & business settings bootstrap on empty Firestore (NO fake users!)
          const seed = createSeedDatabase();
          seedCatalogueToFirestoreIfEmpty({
            settings: seed.settings,
            categories: seed.categories,
            products: seed.products,
            counters: {
              customer: 1000,
              order: 1000,
              invoice: 1000,
              payment: 1000,
              receipt: 1000,
              adjustment: 1000,
              ticket: 1000,
            },
          }).catch(() => {
            // Firestore rules may need to be published first
          });
        }
        dataUnsubs = subscribeScopedCollections(
          profile,
          (patch) => {
            setSyncError(null);
            setDb((prev) => ({ ...prev, ...patch }));
          },
          (err) => {
            console.warn('Firestore subscription notice:', err.message);
            setSyncError(err.message);
          }
        );
      } catch (err) {
        console.error('Auth profile error:', err);
        setSyncError(err instanceof Error ? err.message : 'Unable to load account data.');
        setPortalLoading(false);
      }
    });
    return () => {
      authUnsub();
      dataUnsubs.forEach((u) => u());
    };
  }, []);

  // Live incoming toast when a NEW notification arrives from Firestore across devices
  useEffect(() => {
    if (!user || DATA_MODE !== 'firebase') {
      seenNotifIdsRef.current = new Set(db.notifications.map((n) => n.id));
      notifHydratedRef.current = false;
      return;
    }
    const relevant = db.notifications.filter((n) =>
      user.role === 'customer'
        ? n.customerId === user.customerId || n.audience === 'all'
        : n.audience === 'admin' || n.audience === 'all'
    );
    if (!notifHydratedRef.current) {
      relevant.forEach((n) => seenNotifIdsRef.current.add(n.id));
      if (relevant.length > 0) notifHydratedRef.current = true;
      return;
    }
    for (const n of relevant) {
      if (!seenNotifIdsRef.current.has(n.id)) {
        seenNotifIdsRef.current.add(n.id);
        if (!n.readBy.includes(user.uid)) {
          notify(`🔔 ${n.title}`, 'info');
        }
      }
    }
  }, [db.notifications, user, notify]);

  // Keep user profile synced with db updates (e.g., status/name change)
  useEffect(() => {
    if (!user) return;
    const fresh = db.users.find((u) => u.uid === user.uid);
    if (fresh && (fresh.status !== user.status || fresh.role !== user.role || fresh.displayName !== user.displayName)) {
      setUser(fresh);
    }
  }, [db.users, user]);

  const currentCustomer = useMemo(() => {
    if (!user?.customerId) return null;
    return db.customers.find((c) => c.id === user.customerId) ?? null;
  }, [db.customers, user]);

  const t = useMemo(() => getTranslations(lang), [lang]);
  const cartCount = useMemo(() => cart.reduce((acc, i) => acc + i.qty, 0), [cart]);
  const can = useCallback((perm: StaffPermission) => hasPermission(user, perm), [user]);
  const isStaff = useMemo(() => isStaffRole(user), [user]);

  const requireActor = (): AppUser => {
    if (!user) throw new Error('Please sign in first.');
    return user;
  };

  // Auth
  const login = useCallback(
    async (identifier: string, password: string, options?: { staffOnly?: boolean }): Promise<AppUser> => {
      const idTrim = identifier.trim();
      if (!idTrim || !password) throw new Error('Enter your email and password.');

      if (DATA_MODE === 'firebase' && auth) {
        if (!idTrim.includes('@')) {
          throw new Error(
            options?.staffOnly
              ? 'Please sign in with your registered staff email address.'
              : 'Please sign in with your registered email address.'
          );
        }
        try {
          const cred = await signInWithEmailAndPassword(auth, idTrim, password);
          const resolved = await resolveOrCreateFirebaseUserProfile(cred.user);
          if (!resolved) {
            await firebaseSignOut(auth);
            throw new Error(
              options?.staffOnly
                ? 'This account is not registered as staff or admin. Contact the Owner.'
                : 'Account profile not found. Please contact Adarsh Hosiery Admin.'
            );
          }
          const { user: profile, customer: matchedCustomer } = resolved;
          if (profile.status === 'suspended') {
            await firebaseSignOut(auth);
            throw new Error('This account has been suspended. Please contact Adarsh Hosiery Admin.');
          }
          if (profile.status === 'pending_approval') {
            await firebaseSignOut(auth);
            throw new Error('Your registration is awaiting Admin approval. Once approved, you can sign in.');
          }
          if (options?.staffOnly && profile.role === 'customer') {
            await firebaseSignOut(auth);
            throw new Error(
              'Access denied. This portal is strictly for authorized Adarsh Hosiery admin and staff accounts. Please use the Customer Login instead.'
            );
          }
          if (matchedCustomer) {
            setDb((prev) => ({
              ...prev,
              customers: [matchedCustomer, ...prev.customers.filter((c) => c.id !== matchedCustomer.id)],
            }));
          }
          setUser(profile);
          notify(`Welcome back, ${profile.displayName}!`);
          return profile;
        } catch (err) {
          throw new Error(mapFirebaseAuthError(err, options?.staffOnly));
        }
      }

      // Local fallback mode
      const normPhone = normalizePhone(idTrim);
      const found = db.users.find(
        (u) => u.email.toLowerCase() === idTrim.toLowerCase() || (normPhone.length === 10 && normalizePhone(u.phone) === normPhone)
      );
      if (!found) {
        throw new Error(
          options?.staffOnly
            ? 'Account not found. Check your assigned staff email or contact the Owner.'
            : 'Account not found. Check your email/mobile number or register.'
        );
      }
      if (found.password && found.password !== password) {
        throw new Error('Incorrect password. Please try again.');
      }
      if (found.status === 'suspended') {
        throw new Error('This account has been suspended. Please contact Adarsh Hosiery Admin.');
      }
      if (found.status === 'pending_approval') {
        throw new Error('Your registration is awaiting Admin approval. Once approved, you can sign in.');
      }
      if (options?.staffOnly && found.role === 'customer') {
        throw new Error(
          'Access denied. This portal is strictly for authorized Adarsh Hosiery admin and staff accounts. Please use the Customer Login instead.'
        );
      }
      const updatedUser = { ...found, lastLoginAt: new Date().toISOString() };
      setUser(updatedUser);
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.uid === found.uid ? updatedUser : u)),
      }));
      notify(`Welcome back, ${updatedUser.displayName}!`);
      return updatedUser;
    },
    [db.users, notify]
  );

  const registerCustomer = useCallback(
    async (payload: Parameters<typeof registerCustomerAction>[1]) => {
      if (DATA_MODE === 'firebase' && auth && firestoreDb) {
        try {
          if (payload.email.trim().toLowerCase() === PRIMARY_OWNER_EMAIL) {
            throw new Error('This email is reserved for the Business Owner.');
          }
          const cred = await createUserWithEmailAndPassword(auth, payload.email.trim(), payload.password);
          const now = new Date().toISOString();
          const customerId = genId('cust');
          const customerCode = `CUST-${Date.now().toString().slice(-5)}`;
          const status = db.settings.registrationMode === 'open' ? 'active' : 'pending_approval';
          const customer: Customer = {
            id: customerId,
            customerCode,
            shopName: payload.shopName.trim(),
            ownerName: payload.ownerName.trim(),
            phone: normalizePhone(payload.phone),
            whatsapp: payload.whatsapp ? normalizePhone(payload.whatsapp) : normalizePhone(payload.phone),
            email: payload.email.trim().toLowerCase(),
            billingAddress: payload.billingAddress.trim(),
            shippingAddress: payload.billingAddress.trim(),
            gstin: payload.gstin?.trim().toUpperCase() || '',
            status,
            openingBalance: 0,
            currentBalance: 0,
            createdAt: now,
            updatedAt: now,
          };
          const appUser: AppUser = {
            uid: cred.user.uid,
            email: customer.email || '',
            phone: customer.phone,
            displayName: customer.ownerName,
            role: 'customer', // Strictly locked to customer!
            customerId,
            permissions: [],
            status,
            createdAt: now,
          };
          await setDoc(doc(firestoreDb, 'customers', customerId), customer);
          await createFirestoreUserProfile(appUser);
          const ntfId = genId('ntf');
          await setDoc(doc(firestoreDb, 'notifications', ntfId), {
            id: ntfId,
            audience: 'admin',
            title: `New Customer Registration: ${customer.shopName}`,
            titleHi: `नया ग्राहक पंजीकरण: ${customer.shopName}`,
            message: `${customer.ownerName} (${customer.phone}) ${status === 'pending_approval' ? 'is awaiting Admin approval.' : 'registered a new account.'}`,
            link: '/admin/customers',
            readBy: [],
            createdAt: now,
          }).catch(() => {});
          setDb((prev) => ({
            ...prev,
            customers: [customer, ...prev.customers.filter((c) => c.id !== customerId)],
            users: [appUser, ...prev.users.filter((u) => u.uid !== appUser.uid)],
          }));
          if (status === 'pending_approval') {
            await firebaseSignOut(auth);
            notify(`Registration submitted (${customerCode}). Awaiting Admin approval.`, 'info');
          } else {
            setUser(appUser);
            notify(`Account created! Your Customer ID is ${customerCode}`);
          }
          return { user: appUser, customer };
        } catch (err) {
          throw new Error(mapFirebaseAuthError(err, false));
        }
      }

      const res = registerCustomerAction(db, payload);
      setDb(res.db);
      if (res.user.status === 'active') {
        setUser(res.user);
        notify(`Account created! Your Customer ID is ${res.customer.customerCode}`);
      } else {
        notify(`Registration submitted (${res.customer.customerCode}). Awaiting Admin approval.`, 'info');
      }
      return { user: res.user, customer: res.customer };
    },
    [db, notify]
  );

  const resetPassword = useCallback(async (emailOrPhone: string) => {
    if (DATA_MODE === 'firebase' && auth) {
      if (!emailOrPhone.includes('@')) {
        throw new Error('Enter your registered email address to receive a password reset link.');
      }
      await sendPasswordResetEmail(auth, emailOrPhone.trim());
      return 'Password reset link sent to your email address.';
    }
    return `If an account exists for ${emailOrPhone.trim()}, a password reset instruction has been queued.`;
  }, []);

  const logout = useCallback(async () => {
    if (DATA_MODE === 'firebase' && auth) {
      await firebaseSignOut(auth);
    }
    setUser(null);
    notify('Signed out securely.', 'info');
  }, [notify]);

  // Cart & Discovery
  const addToCart = useCallback(
    (productId: string, variantId: string | undefined, qty: number) => {
      const prod = db.products.find((p) => p.id === productId);
      if (!prod) return;
      const resolvedVarId = variantId || prod.variants[0]?.id;
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.productId === productId && i.variantId === resolvedVarId);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], qty: copy[idx].qty + qty };
          return copy;
        }
        return [...prev, { productId, variantId: resolvedVarId, qty }];
      });
      notify(`${prod.nameEn} added to cart`);
    },
    [db.products, notify]
  );

  const updateCartQty = useCallback((productId: string, variantId: string | undefined, qty: number) => {
    setCart((prev) =>
      qty <= 0
        ? prev.filter((i) => !(i.productId === productId && i.variantId === variantId))
        : prev.map((i) => (i.productId === productId && i.variantId === variantId ? { ...i, qty } : i))
    );
  }, []);

  const removeFromCart = useCallback((productId: string, variantId: string | undefined) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variantId === variantId)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const reorderFromOrder = useCallback(
    (order: Order) => {
      setCart((prev) => {
        const next = [...prev];
        for (const item of order.items) {
          const exists = db.products.find((p) => p.id === item.productId && p.active);
          if (!exists) continue;
          const idx = next.findIndex((c) => c.productId === item.productId && c.variantId === item.variantId);
          if (idx >= 0) next[idx] = { ...next[idx], qty: next[idx].qty + item.qty };
          else next.push({ productId: item.productId, variantId: item.variantId, qty: item.qty });
        }
        return next;
      });
      notify(`Items from ${order.orderNumber} added to cart`);
    },
    [db.products, notify]
  );

  const trackViewed = useCallback((productId: string) => {
    setRecentlyViewed((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 8));
  }, []);

  // Customer actions
  const placeOrder = useCallback(
    (payload: {
      deliveryMethod: DeliveryMethod;
      shippingAddress?: string;
      paymentMethod: PaymentMethod;
      paymentRef?: string;
      orderNotes?: string;
    }) => {
      const actor = requireActor();
      if (!actor.customerId) throw new Error('Only wholesale customer accounts can submit orders.');
      const res = createOrderAction(dbRef.current, actor, { customerId: actor.customerId, cart, ...payload });
      commitDb(res.db);
      setCart([]);
      notify(`Order ${res.order.orderNumber} submitted successfully!`);
      return res.order;
    },
    [cart, user, notify, commitDb]
  );

  const updateMyProfile = useCallback(
    (patch: Partial<Pick<Customer, 'ownerName' | 'phone' | 'whatsapp' | 'email' | 'billingAddress' | 'shippingAddress' | 'gstin'>>) => {
      const actor = requireActor();
      if (!actor.customerId) return;
      commitDb((prev) => updateCustomerProfileAction(prev, actor, actor.customerId!, patch));
      notify('Profile updated.');
    },
    [user, notify, commitDb]
  );

  const submitTicket = useCallback(
    (payload: { category: SupportTicket['category']; subject: string; message: string; relatedRef?: string }) => {
      const actor = requireActor();
      if (!actor.customerId) return;
      commitDb((prev) => createTicketAction(prev, actor, { customerId: actor.customerId!, ...payload }));
      notify('Support request submitted. Our team will review it shortly.');
    },
    [user, notify, commitDb]
  );

  const markNotificationsRead = useCallback(
    (ids: string[]) => {
      if (!user) return;
      commitDb((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          ids.includes(n.id) && !n.readBy.includes(user.uid) ? { ...n, readBy: [...n.readBy, user.uid] } : n
        ),
      }));
    },
    [user, commitDb]
  );

  // Admin actions
  const postInvoice = useCallback(
    (payload: Parameters<typeof postInvoiceAction>[2]) => {
      const actor = requireActor();
      const res = postInvoiceAction(dbRef.current, actor, payload);
      commitDb(res.db);
      notify(`Invoice ${res.invoice.invoiceNumber} posted to ledger!`);
    },
    [user, notify, commitDb]
  );

  const updateOrderStatus = useCallback(
    (payload: Parameters<typeof updateOrderStatusAction>[2]) => {
      const actor = requireActor();
      commitDb((prev) => updateOrderStatusAction(prev, actor, payload));
      notify(`Order updated to ${payload.nextStatus}`);
    },
    [user, notify, commitDb]
  );

  const recordPayment = useCallback(
    (payload: Parameters<typeof recordPaymentAction>[2]) => {
      const actor = requireActor();
      const res = recordPaymentAction(dbRef.current, actor, payload);
      commitDb(res.db);
      if (res.receipt) notify(`Payment verified & receipt ${res.receipt.receiptNumber} issued!`);
      else notify(`Payment ${res.payment.paymentNumber} recorded as Pending Verification.`, 'info');
      return res.receipt;
    },
    [user, notify, commitDb]
  );

  const verifyPayment = useCallback(
    (paymentId: string) => {
      const actor = requireActor();
      const res = verifyPaymentAction(dbRef.current, actor, paymentId);
      commitDb(res.db);
      notify(`Verified! Receipt ${res.receipt.receiptNumber} created & ledger updated.`);
      return res.receipt;
    },
    [user, notify, commitDb]
  );

  const markPaymentFailed = useCallback(
    (paymentId: string, reason: string) => {
      const actor = requireActor();
      commitDb((prev) => markPaymentFailedAction(prev, actor, paymentId, reason));
      notify('Payment marked as failed.', 'info');
    },
    [user, notify, commitDb]
  );

  const reversePayment = useCallback(
    (paymentId: string, reason: string) => {
      const actor = requireActor();
      commitDb((prev) => reversePaymentAction(prev, actor, paymentId, reason));
      notify('Payment reversed with linked ledger debit. Original receipt preserved.', 'info');
    },
    [user, notify, commitDb]
  );

  const updateReceiptManual = useCallback(
    (payload: Parameters<typeof updateReceiptManualAction>[2]) => {
      const actor = requireActor();
      const res = updateReceiptManualAction(dbRef.current, actor, payload);
      commitDb(res.db);
      if (res.delta !== 0) {
        notify(
          `Receipt ${res.receipt.receiptNumber} updated & ledger auto-adjusted (${res.adjustmentNumber})!`
        );
      } else {
        notify(`Receipt ${res.receipt.receiptNumber} details updated.`);
      }
      return { receipt: res.receipt, delta: res.delta, adjustmentNumber: res.adjustmentNumber };
    },
    [user, notify, commitDb]
  );

  const postAdjustment = useCallback(
    (payload: Parameters<typeof postAdjustmentAction>[2]) => {
      const actor = requireActor();
      commitDb((prev) => postAdjustmentAction(prev, actor, payload));
      notify('Adjustment approved and posted to ledger.');
    },
    [user, notify, commitDb]
  );

  const createCustomerByAdmin = useCallback(
    (payload: Parameters<typeof createCustomerByAdminAction>[2]) => {
      const actor = requireActor();
      commitDb((prev) => createCustomerByAdminAction(prev, actor, payload));
      notify(`Customer ${payload.shopName} added!`);
    },
    [user, notify, commitDb]
  );

  const updateCustomerStatus = useCallback(
    (customerId: string, status: Customer['status']) => {
      const actor = requireActor();
      commitDb((prev) => updateCustomerStatusAction(prev, actor, customerId, status));
      notify('Customer account updated.');
    },
    [user, notify, commitDb]
  );

  const upsertProduct = useCallback(
    (product: Omit<Product, 'createdAt' | 'updatedAt'> & { createdAt?: string; updatedAt?: string }) => {
      const actor = requireActor();
      commitDb((prev) => upsertProductAction(prev, actor, product));
      notify(`Product ${product.nameEn} saved.`);
    },
    [user, notify, commitDb]
  );

  const adjustStock = useCallback(
    (productId: string, variantId: string | undefined, newStock: number, reason: string) => {
      const actor = requireActor();
      commitDb((prev) => adjustStockAction(prev, actor, productId, variantId, newStock, reason));
      notify('Stock updated & logged.');
    },
    [user, notify, commitDb]
  );

  const upsertCategory = useCallback(
    (cat: Category) => {
      const actor = requireActor();
      commitDb((prev) => upsertCategoryAction(prev, actor, cat));
      notify(`Category ${cat.nameEn} saved.`);
    },
    [user, notify, commitDb]
  );

  const resolveTicket = useCallback(
    (ticketId: string, status: SupportTicket['status'], resolution: string) => {
      const actor = requireActor();
      commitDb((prev) => resolveTicketAction(prev, actor, ticketId, status, resolution));
      notify('Ticket updated.');
    },
    [user, notify, commitDb]
  );

  const upsertStaff = useCallback(
    (payload: Parameters<typeof upsertStaffAction>[2]) => {
      const actor = requireActor();
      commitDb((prev) => upsertStaffAction(prev, actor, payload));
      notify(`Staff profile ${payload.displayName} saved.`);
    },
    [user, notify, commitDb]
  );

  const updateSettings = useCallback(
    (patch: Partial<BusinessSettings>) => {
      const actor = requireActor();
      commitDb((prev) => updateSettingsAction(prev, actor, patch));
      notify('Business settings saved.');
    },
    [user, notify, commitDb]
  );

  const value: AppContextValue = {
    dataMode: DATA_MODE,
    db,
    user,
    currentCustomer,
    portalLoading,
    syncError,
    lang,
    t,
    setLang,
    cart,
    cartCount,
    recentlyViewed,
    toasts,
    notify,
    dismissToast,
    can,
    isStaff,
    login,
    registerCustomer,
    resetPassword,
    logout,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    reorderFromOrder,
    trackViewed,
    placeOrder,
    updateMyProfile,
    submitTicket,
    markNotificationsRead,
    postInvoice,
    updateOrderStatus,
    recordPayment,
    verifyPayment,
    markPaymentFailed,
    reversePayment,
    updateReceiptManual,
    postAdjustment,
    createCustomerByAdmin,
    updateCustomerStatus,
    upsertProduct,
    adjustStock,
    upsertCategory,
    resolveTicket,
    upsertStaff,
    updateSettings,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
