import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { OrderRecord, UserProfile } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

function clipStr(val: string | undefined | null, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function buildSafeName(name: string | undefined | null, email: string): string {
  const cleaned = clipStr(name, 80);
  if (cleaned.length >= 2) return cleaned;
  const fallback = clipStr(email.split('@')[0], 80);
  return fallback.length >= 2 ? fallback : 'Guest Member';
}

function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'SC';
  return parts
    .map((p) => p[0]?.toUpperCase() || '')
    .slice(0, 2)
    .join('')
    .slice(0, 6);
}

export interface FirestoreUserDoc {
  uid: string;
  email: string;
  name: string;
  initials?: string;
  avatar?: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  customerId?: string;
  tier?: string;
  crumbsBalance: number;
  totalOrders?: number;
  lifetimeSpend?: number;
  lastOrderDate?: string;
  favoriteItem?: string;
  memberSince?: string;
}

const inFlightProfileLoads = new Map<string, Promise<FirestoreUserDoc>>();

export function loadOrCreateFirestoreUserProfile(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  photoURL?: string | null;
  adminCustomer?: Partial<UserProfile> | null;
}): Promise<FirestoreUserDoc> {
  const existingPromise = inFlightProfileLoads.get(params.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = loadOrCreateFirestoreUserProfileInternal(params).finally(() => {
    inFlightProfileLoads.delete(params.uid);
  });
  inFlightProfileLoads.set(params.uid, run);
  return run;
}

async function loadOrCreateFirestoreUserProfileInternal(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  photoURL?: string | null;
  adminCustomer?: Partial<UserProfile> | null;
}): Promise<FirestoreUserDoc> {
  const path = `users/${params.uid}`;
  const docRef = doc(db, 'users', params.uid);
  const admin = params.adminCustomer || {};
  let currentOp: OperationType = OperationType.GET;

  try {
    return await runTransaction(db, async (tx) => {
      currentOp = OperationType.GET;
      const existingSnap = await tx.get(docRef);

      if (!existingSnap.exists()) {
        const safeName = buildSafeName(admin.name || params.displayName, params.email);
        const memberSince = new Date().toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
        });
        const lifetimeSpend =
          typeof admin.lifetimeSpend === 'number' && admin.lifetimeSpend >= 0
            ? admin.lifetimeSpend
            : 0;
        const crumbsBalance = Math.max(0, Math.round(lifetimeSpend * 1.5));

        const newDoc: Record<string, unknown> = {
          uid: params.uid,
          email: clipStr(params.email, 100),
          name: safeName,
          initials: clipStr(admin.initials || computeInitials(safeName), 6),
          avatar: clipStr(params.photoURL || admin.avatar, 500),
          crumbsBalance,
          memberSince: clipStr(memberSince, 40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        if (admin.phone) newDoc.phone = clipStr(admin.phone, 20);
        if (admin.address) newDoc.address = clipStr(admin.address, 160);
        if (admin.city) newDoc.city = clipStr(admin.city, 60);
        if (admin.postalCode) newDoc.postalCode = clipStr(admin.postalCode, 10);
        if (admin.customerId) newDoc.customerId = clipStr(admin.customerId, 64);
        if (admin.tier) newDoc.tier = clipStr(admin.tier, 40);
        if (typeof admin.totalOrders === 'number' && admin.totalOrders >= 0) {
          newDoc.totalOrders = Math.floor(admin.totalOrders);
        }
        if (typeof admin.lifetimeSpend === 'number' && admin.lifetimeSpend >= 0) {
          newDoc.lifetimeSpend = admin.lifetimeSpend;
        }
        if (admin.lastOrderDate) newDoc.lastOrderDate = clipStr(admin.lastOrderDate, 40);
        if (admin.favoriteItem) newDoc.favoriteItem = clipStr(admin.favoriteItem, 80);

        currentOp = OperationType.CREATE;
        tx.set(docRef, newDoc);

        return {
          uid: params.uid,
          email: String(newDoc.email),
          name: String(newDoc.name),
          initials: String(newDoc.initials || ''),
          avatar: String(newDoc.avatar || ''),
          phone: typeof newDoc.phone === 'string' ? newDoc.phone : '',
          address: typeof newDoc.address === 'string' ? newDoc.address : '',
          city: typeof newDoc.city === 'string' ? newDoc.city : '',
          postalCode: typeof newDoc.postalCode === 'string' ? newDoc.postalCode : '',
          customerId: typeof newDoc.customerId === 'string' ? newDoc.customerId : undefined,
          tier: typeof newDoc.tier === 'string' ? newDoc.tier : undefined,
          crumbsBalance,
          totalOrders: typeof newDoc.totalOrders === 'number' ? newDoc.totalOrders : undefined,
          lifetimeSpend: typeof newDoc.lifetimeSpend === 'number' ? newDoc.lifetimeSpend : undefined,
          lastOrderDate: typeof newDoc.lastOrderDate === 'string' ? newDoc.lastOrderDate : undefined,
          favoriteItem: typeof newDoc.favoriteItem === 'string' ? newDoc.favoriteItem : undefined,
          memberSince: String(newDoc.memberSince || ''),
        };
      }

      const data = existingSnap.data() as Record<string, unknown>;
      const mergedName = buildSafeName(
        (typeof data.name === 'string' && data.name) || admin.name || params.displayName,
        params.email
      );
      const avatar = clipStr(
        params.photoURL || (typeof data.avatar === 'string' ? data.avatar : ''),
        500
      );

      const patch: Record<string, unknown> = {};
      if (avatar && avatar !== data.avatar) patch.avatar = avatar;
      if (admin.customerId && admin.customerId !== data.customerId) {
        patch.customerId = clipStr(admin.customerId, 64);
      }
      if (admin.tier && admin.tier !== data.tier) patch.tier = clipStr(admin.tier, 40);
      if (typeof admin.totalOrders === 'number' && admin.totalOrders !== data.totalOrders) {
        patch.totalOrders = Math.max(0, Math.floor(admin.totalOrders));
      }
      if (typeof admin.lifetimeSpend === 'number' && admin.lifetimeSpend !== data.lifetimeSpend) {
        patch.lifetimeSpend = Math.max(0, admin.lifetimeSpend);
      }
      if (admin.lastOrderDate && admin.lastOrderDate !== data.lastOrderDate) {
        patch.lastOrderDate = clipStr(admin.lastOrderDate, 40);
      }
      if (admin.favoriteItem && admin.favoriteItem !== data.favoriteItem) {
        patch.favoriteItem = clipStr(admin.favoriteItem, 80);
      }

      if (Object.keys(patch).length > 0) {
        patch.updatedAt = serverTimestamp();
        currentOp = OperationType.UPDATE;
        tx.update(docRef, patch);
      }

      return {
        uid: params.uid,
        email: params.email,
        name: mergedName,
        initials:
          typeof data.initials === 'string' && data.initials
            ? data.initials
            : computeInitials(mergedName),
        avatar,
        phone: typeof data.phone === 'string' ? data.phone : admin.phone || '',
        address: typeof data.address === 'string' ? data.address : admin.address || '',
        city: typeof data.city === 'string' ? data.city : admin.city || '',
        postalCode: typeof data.postalCode === 'string' ? data.postalCode : admin.postalCode || '',
        customerId:
          typeof data.customerId === 'string' ? data.customerId : admin.customerId || undefined,
        tier: typeof data.tier === 'string' ? data.tier : admin.tier || undefined,
        crumbsBalance: typeof data.crumbsBalance === 'number' ? data.crumbsBalance : 0,
        totalOrders:
          typeof data.totalOrders === 'number' ? data.totalOrders : admin.totalOrders ?? undefined,
        lifetimeSpend:
          typeof data.lifetimeSpend === 'number'
            ? data.lifetimeSpend
            : admin.lifetimeSpend ?? undefined,
        lastOrderDate:
          typeof data.lastOrderDate === 'string'
            ? data.lastOrderDate
            : admin.lastOrderDate ?? undefined,
        favoriteItem:
          typeof data.favoriteItem === 'string'
            ? data.favoriteItem
            : admin.favoriteItem ?? undefined,
        memberSince: typeof data.memberSince === 'string' ? data.memberSince : '',
      };
    });
  } catch (err) {
    handleFirestoreError(err, currentOp, path);
  }
}

export async function updateFirestoreUserProfile(
  uid: string,
  updates: {
    name?: string;
    phone?: string;
    address?: string;
    city?: string;
    postalCode?: string;
    customerId?: string;
    tier?: string;
    crumbsBalance?: number;
    totalOrders?: number;
    lifetimeSpend?: number;
    lastOrderDate?: string;
    favoriteItem?: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const docRef = doc(db, 'users', uid);
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.name !== undefined) {
    const safe = clipStr(updates.name, 80);
    if (safe.length >= 2) {
      patch.name = safe;
      patch.initials = computeInitials(safe);
    }
  }
  if (updates.phone !== undefined) patch.phone = clipStr(updates.phone, 20);
  if (updates.address !== undefined) patch.address = clipStr(updates.address, 160);
  if (updates.city !== undefined) patch.city = clipStr(updates.city, 60);
  if (updates.postalCode !== undefined) patch.postalCode = clipStr(updates.postalCode, 10);
  if (updates.customerId !== undefined) patch.customerId = clipStr(updates.customerId, 64);
  if (updates.tier !== undefined) patch.tier = clipStr(updates.tier, 40);
  if (updates.crumbsBalance !== undefined) {
    patch.crumbsBalance = Math.max(0, Math.floor(updates.crumbsBalance));
  }
  if (updates.totalOrders !== undefined) {
    patch.totalOrders = Math.max(0, Math.floor(updates.totalOrders));
  }
  if (updates.lifetimeSpend !== undefined) {
    patch.lifetimeSpend = Math.max(0, Number(updates.lifetimeSpend));
  }
  if (updates.lastOrderDate !== undefined) patch.lastOrderDate = clipStr(updates.lastOrderDate, 40);
  if (updates.favoriteItem !== undefined) patch.favoriteItem = clipStr(updates.favoriteItem, 80);

  try {
    await updateDoc(docRef, patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveFirestoreUserOrderRef(
  uid: string,
  email: string,
  order: OrderRecord
): Promise<void> {
  const cleanId = clipStr(order.id.replace(/^#/, ''), 64).replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) return;
  const path = `users/${uid}/orders/${cleanId}`;
  const docRef = doc(db, 'users', uid, 'orders', cleanId);

  const payload: Record<string, unknown> = {
    orderId: cleanId,
    ownerUid: uid,
    orderNumber: clipStr(order.orderNumber || `#${cleanId}`, 64),
    customerEmail: clipStr(email, 100),
    title: clipStr(order.title || `Order #${cleanId}`, 140),
    total: Math.max(0, Number(order.total || 0)),
    status: clipStr(order.status || 'Processing', 40),
    createdAt: serverTimestamp(),
  };
  if (order.customerPhone) payload.customerPhone = clipStr(order.customerPhone, 20);
  if (order.paymentStatus) payload.paymentStatus = clipStr(order.paymentStatus, 80);
  if (order.deliveryDate) payload.deliveryDate = clipStr(order.deliveryDate, 80);

  let existingSnap;
  try {
    existingSnap = await getDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (existingSnap.exists()) {
    const patch: Record<string, unknown> = {};
    if (order.status) patch.status = clipStr(order.status, 40);
    if (order.paymentStatus) patch.paymentStatus = clipStr(order.paymentStatus, 80);
    if (order.deliveryDate) patch.deliveryDate = clipStr(order.deliveryDate, 80);
    if (order.customerPhone) patch.customerPhone = clipStr(order.customerPhone, 20);
    if (Object.keys(patch).length > 0) {
      try {
        await updateDoc(docRef, patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
    return;
  }

  try {
    await setDoc(docRef, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listFirestoreUserOrderIds(uid: string): Promise<string[]> {
  const path = `users/${uid}/orders`;
  try {
    const q = query(
      collection(db, 'users', uid, 'orders'),
      where('ownerUid', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
