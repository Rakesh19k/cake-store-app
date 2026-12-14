import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  auth,
  googleProvider,
  listFirestoreUserOrderIds,
  loadOrCreateFirestoreUserProfile,
  saveFirestoreUserOrderRef,
  updateFirestoreUserProfile,
} from '../firebase';
import { OrderRecord, StorefrontConfig, UserProfile } from '../types';

export interface CustomCommission {
  id: string;
  eventType: string;
  tiers: number;
  guests: number;
  palette: string;
  flavour: string;
  eventDate: string;
  contactPhone: string;
  estimatedTotal: number;
  notes: string;
  submittedAt: string;
}

interface AuthSession {
  authReady: boolean;
  isAuthenticated: boolean;
  uid: string | null;
  authError: string | null;
  signingIn: boolean;
}

interface AccountState {
  auth: AuthSession;
  profile: UserProfile;
  orders: OrderRecord[];
  lastPlacedOrderId: string | null;
  syncingAuth: boolean;
  authSyncError: string | null;
  loadingOrders: boolean;
  ordersError: string | null;
  placingOrder: boolean;
  savingProfile: boolean;
  newsletterSubscribed: boolean;
  newsletterEmail: string;
  commissions: CustomCommission[];
  config: StorefrontConfig | null;
  configLoaded: boolean;
}

const emptyProfile: UserProfile = {
  uid: '',
  name: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  postalCode: '',
  memberSince: '',
  crumbsBalance: 0,
  avatar: '',
};

export interface CustomerSyncPayload {
  phone?: string;
  name: string;
  email: string;
  address: string;
  city: string;
  postalCode: string;
}

interface AdminCustomerPayload {
  id?: string;
  name?: string;
  initials?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  totalOrders?: number;
  lifetimeSpend?: number;
  lastOrderDate?: string;
  tier?: string;
  favoriteItem?: string;
  avatar?: string;
}

interface AdminCustomerResponse {
  created: boolean;
  syncedToAdmin?: boolean;
  customer: AdminCustomerPayload;
  orders?: OrderRecord[];
}

interface GoogleSessionSyncResult {
  uid: string;
  profile: UserProfile;
  orders: OrderRecord[];
  syncedToAdmin: boolean;
}

export interface CreateOrderPayload {
  recipientName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  deliveryVenue: string;
  deliveryDate: string;
  deliveryWindow: string;
  paymentMethod: 'card' | 'apple_pay' | 'cod';
  paymentLast4?: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  specialInstructions?: string;
  orderCreatedAt?: string;
  orderDate?: string;
  orderTime?: string;
  items: Array<{
    productId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    flavour: string;
    sizeLabel: string;
  }>;
}

async function getActiveIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with your Google account.');
  }
  return user.getIdToken();
}

const inFlightSessionSyncs = new Map<string, Promise<GoogleSessionSyncResult>>();

function syncSignedInUser(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  photoURL?: string | null;
  idToken: string;
}): Promise<GoogleSessionSyncResult> {
  const existing = inFlightSessionSyncs.get(params.uid);
  if (existing) {
    return existing;
  }

  const run = syncSignedInUserInternal(params).finally(() => {
    inFlightSessionSyncs.delete(params.uid);
  });
  inFlightSessionSyncs.set(params.uid, run);
  return run;
}

async function syncSignedInUserInternal(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  photoURL?: string | null;
  idToken: string;
}): Promise<GoogleSessionSyncResult> {
  const fsProfile = await loadOrCreateFirestoreUserProfile({
    uid: params.uid,
    email: params.email,
    displayName: params.displayName,
    photoURL: params.photoURL,
  });

  let orderIds: string[] = [];
  try {
    orderIds = await listFirestoreUserOrderIds(params.uid);
  } catch {
    orderIds = [];
  }

  let adminCustomer: AdminCustomerPayload = {};
  let orders: OrderRecord[] = [];
  let syncedToAdmin = false;

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.idToken}`,
      },
      body: JSON.stringify({
        idToken: params.idToken,
        name: fsProfile.name,
        phone: fsProfile.phone || undefined,
        address: fsProfile.address || undefined,
        city: fsProfile.city || undefined,
        postalCode: fsProfile.postalCode || undefined,
        orderIds,
      }),
      signal: controller.signal,
    }).finally(() => window.clearTimeout(timeoutId));

    if (res.ok) {
      const data = (await res.json()) as {
        syncedToAdmin?: boolean;
        customer?: AdminCustomerPayload;
        orders?: OrderRecord[];
      };
      syncedToAdmin = Boolean(data.syncedToAdmin);
      adminCustomer = data.customer || {};
      orders = Array.isArray(data.orders) ? data.orders : [];
    }
  } catch {
    // Keep authenticated with Firestore profile if Admin API is temporarily unavailable
  }

  const computedTotalOrders =
    orders.length > 0 ? orders.length : fsProfile.totalOrders ?? adminCustomer.totalOrders;
  const computedSpend =
    orders.length > 0
      ? orders.reduce((sum, o) => sum + Number(o.total || 0), 0)
      : fsProfile.lifetimeSpend ?? adminCustomer.lifetimeSpend ?? 0;

  const mergedProfile: UserProfile = {
    uid: params.uid,
    customerId: adminCustomer.id || fsProfile.customerId,
    name: fsProfile.name || adminCustomer.name || params.displayName || params.email.split('@')[0],
    initials: fsProfile.initials || adminCustomer.initials,
    email: params.email,
    phone: fsProfile.phone || adminCustomer.phone || '',
    address: fsProfile.address || adminCustomer.address || '',
    city: fsProfile.city || adminCustomer.city || '',
    postalCode: fsProfile.postalCode || adminCustomer.postalCode || '',
    memberSince: fsProfile.memberSince || 'Member',
    crumbsBalance: fsProfile.crumbsBalance || Math.round(computedSpend * 1.5),
    avatar: params.photoURL || fsProfile.avatar || adminCustomer.avatar || '',
    totalOrders: computedTotalOrders,
    lifetimeSpend: computedSpend,
    lastOrderDate: orders[0]?.date || adminCustomer.lastOrderDate || fsProfile.lastOrderDate,
    tier: adminCustomer.tier || fsProfile.tier,
    favoriteItem: adminCustomer.favoriteItem || fsProfile.favoriteItem,
  };

  if (syncedToAdmin) {
    await updateFirestoreUserProfile(params.uid, {
      customerId: mergedProfile.customerId,
      tier: mergedProfile.tier,
      totalOrders: mergedProfile.totalOrders,
      lifetimeSpend: mergedProfile.lifetimeSpend,
      lastOrderDate: mergedProfile.lastOrderDate,
      favoriteItem: mergedProfile.favoriteItem,
    }).catch(() => undefined);
  }

  return {
    uid: params.uid,
    profile: mergedProfile,
    orders,
    syncedToAdmin,
  };
}

export const fetchStorefrontConfig = createAsyncThunk<
  StorefrontConfig,
  void,
  { rejectValue: string }
>('account/fetchStorefrontConfig', async (_, { rejectWithValue }) => {
  try {
    const res = await fetch('/api/config');
    const data = (await res.json()) as StorefrontConfig & { error?: string };
    if (!res.ok) {
      return rejectWithValue(data.error || 'Unable to load storefront configuration.');
    }
    return data;
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Unable to reach server config.');
  }
});

export const signInWithGoogle = createAsyncThunk<
  GoogleSessionSyncResult,
  void,
  { rejectValue: string }
>('account/signInWithGoogle', async (_, { rejectWithValue }) => {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    const user = credential.user;
    if (!user.email) {
      return rejectWithValue('Google account did not return an email address.');
    }
    const idToken = await user.getIdToken();
    return await syncSignedInUser({
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      idToken,
    });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return rejectWithValue('Google sign-in popup was closed before completing.');
    }
    if (code === 'auth/popup-blocked') {
      return rejectWithValue('Pop-up was blocked by your browser. Please allow pop-ups to sign in.');
    }
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to sign in with Google.'
    );
  }
});

export const hydrateGoogleSession = createAsyncThunk<
  GoogleSessionSyncResult,
  { uid: string; email: string; displayName?: string | null; photoURL?: string | null },
  { rejectValue: string }
>('account/hydrateGoogleSession', async (userInfo, { rejectWithValue }) => {
  try {
    const idToken = await getActiveIdToken();
    return await syncSignedInUser({
      ...userInfo,
      idToken,
    });
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to restore Google session.'
    );
  }
});

export const signOutGoogleUser = createAsyncThunk<void, void>(
  'account/signOutGoogleUser',
  async () => {
    await signOut(auth);
  }
);

export const saveCustomerProfile = createAsyncThunk<
  AdminCustomerResponse & { savedLocally: boolean },
  CustomerSyncPayload,
  { rejectValue: string }
>('account/saveCustomerProfile', async (payload, { rejectWithValue }) => {
  try {
    const user = auth.currentUser;
    if (!user || !user.email) {
      return rejectWithValue('Please sign in with Google to save your profile.');
    }
    const idToken = await user.getIdToken();

    await updateFirestoreUserProfile(user.uid, {
      name: payload.name,
      phone: payload.phone || '',
      address: payload.address,
      city: payload.city,
      postalCode: payload.postalCode,
    });

    let orderIds: string[] = [];
    try {
      orderIds = await listFirestoreUserOrderIds(user.uid);
    } catch {
      orderIds = [];
    }

    const res = await fetch('/api/customers/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        ...payload,
        email: user.email,
        orderIds,
      }),
    });
    const data = (await res.json()) as AdminCustomerResponse & { error?: string };
    if (!res.ok) {
      return rejectWithValue(data.error || 'Unable to sync profile with Admin database.');
    }

    if (data.customer?.id || data.customer?.tier) {
      await updateFirestoreUserProfile(user.uid, {
        customerId: data.customer.id,
        tier: data.customer.tier,
      }).catch(() => undefined);
    }

    return { ...data, savedLocally: true };
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Unable to save profile.');
  }
});

export const fetchCustomerOrders = createAsyncThunk<
  OrderRecord[],
  { phone?: string } | undefined,
  { rejectValue: string }
>('account/fetchCustomerOrders', async (params, { rejectWithValue }) => {
  try {
    const user = auth.currentUser;
    if (!user) return [];
    const idToken = await user.getIdToken();

    let orderIds: string[] = [];
    try {
      orderIds = await listFirestoreUserOrderIds(user.uid);
    } catch {
      orderIds = [];
    }

    const search = new URLSearchParams();
    if (params?.phone?.trim()) search.set('phone', params.phone.trim());
    if (orderIds.length > 0) search.set('orderIds', orderIds.join(','));

    const qs = search.toString();
    const res = await fetch(`/api/orders${qs ? `?${qs}` : ''}`, {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    const data = (await res.json()) as { orders?: OrderRecord[]; error?: string };
    if (!res.ok) {
      return rejectWithValue(data.error || 'Unable to fetch customer orders.');
    }
    return Array.isArray(data.orders) ? data.orders : [];
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Unable to fetch orders.');
  }
});

export const refreshSingleOrder = createAsyncThunk<
  OrderRecord,
  string,
  { rejectValue: string }
>('account/refreshSingleOrder', async (orderId, { rejectWithValue }) => {
  try {
    const idToken = await getActiveIdToken();
    const cleanId = orderId.replace(/^#/, '');
    const res = await fetch(`/api/orders/${encodeURIComponent(cleanId)}`, {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    const data = (await res.json()) as { order?: OrderRecord; error?: string };
    if (!res.ok || !data.order) {
      return rejectWithValue(data.error || 'Order not found.');
    }
    return data.order;
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Unable to refresh order.');
  }
});

export const createStorefrontOrder = createAsyncThunk<
  OrderRecord,
  CreateOrderPayload,
  { rejectValue: string }
>('account/createStorefrontOrder', async (payload, { rejectWithValue }) => {
  try {
    const user = auth.currentUser;
    if (!user || !user.email) {
      return rejectWithValue('Please sign in with Google before placing an order.');
    }
    const idToken = await user.getIdToken();

    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        ...payload,
        customerEmail: user.email,
      }),
    });
    const data = (await res.json()) as { order?: OrderRecord; error?: string };
    if (!res.ok || !data.order) {
      return rejectWithValue(data.error || 'Unable to submit order to database.');
    }

    await saveFirestoreUserOrderRef(user.uid, user.email, data.order).catch(() => undefined);
    await updateFirestoreUserProfile(user.uid, {
      phone: payload.customerPhone,
      address: payload.shippingAddress.split(',')[0]?.trim() || payload.shippingAddress,
      city: payload.city,
      postalCode: payload.postalCode,
    }).catch(() => undefined);

    return data.order;
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Unable to submit order.');
  }
});

export const fetchCommissions = createAsyncThunk<
  CustomCommission[],
  void,
  { rejectValue: string }
>('account/fetchCommissions', async (_, { rejectWithValue }) => {
  try {
    const res = await fetch('/api/commissions');
    const data = (await res.json()) as { commissions?: CustomCommission[]; error?: string };
    if (!res.ok) {
      return rejectWithValue(data.error || 'Unable to load commissions.');
    }
    return Array.isArray(data.commissions) ? data.commissions : [];
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Unable to load commissions.');
  }
});

export const submitCommissionInquiry = createAsyncThunk<
  CustomCommission,
  Omit<CustomCommission, 'id' | 'estimatedTotal' | 'submittedAt'>,
  { rejectValue: string }
>('account/submitCommissionInquiry', async (payload, { rejectWithValue }) => {
  try {
    const res = await fetch('/api/commissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { commission?: CustomCommission; error?: string };
    if (!res.ok || !data.commission) {
      return rejectWithValue(data.error || 'Unable to submit commission.');
    }
    return data.commission;
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Unable to submit commission.');
  }
});

export const subscribeNewsletterApi = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>('account/subscribeNewsletterApi', async (email, { rejectWithValue }) => {
  try {
    const res = await fetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = (await res.json()) as { email?: string; error?: string };
    if (!res.ok) {
      return rejectWithValue(data.error || 'Unable to subscribe.');
    }
    return data.email || email;
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Unable to subscribe.');
  }
});

const initialState: AccountState = {
  auth: {
    authReady: false,
    isAuthenticated: false,
    uid: null,
    authError: null,
    signingIn: false,
  },
  profile: emptyProfile,
  orders: [],
  lastPlacedOrderId: null,
  syncingAuth: false,
  authSyncError: null,
  loadingOrders: false,
  ordersError: null,
  placingOrder: false,
  savingProfile: false,
  newsletterSubscribed: false,
  newsletterEmail: '',
  commissions: [],
  config: null,
  configLoaded: false,
};

function mergeCustomerIntoProfile(
  current: UserProfile,
  c: AdminCustomerPayload
): UserProfile {
  const lifetimeSpend = c.lifetimeSpend ?? current.lifetimeSpend ?? 0;
  return {
    ...current,
    customerId: c.id || current.customerId,
    name: c.name || current.name,
    initials: c.initials || current.initials,
    email: c.email || current.email,
    phone: c.phone ?? current.phone,
    address: c.address ?? current.address,
    city: c.city ?? current.city,
    postalCode: c.postalCode ?? current.postalCode,
    avatar: c.avatar || current.avatar,
    totalOrders: c.totalOrders ?? current.totalOrders,
    lifetimeSpend,
    crumbsBalance: current.crumbsBalance || Math.round(lifetimeSpend * 1.5),
    lastOrderDate: c.lastOrderDate ?? current.lastOrderDate,
    tier: c.tier ?? current.tier,
    favoriteItem: c.favoriteItem ?? current.favoriteItem,
  };
}

const accountSlice = createSlice({
  name: 'account',
  initialState,
  reducers: {
    setAuthReadySignedOut(state) {
      state.auth.authReady = true;
      state.auth.isAuthenticated = false;
      state.auth.uid = null;
      state.auth.signingIn = false;
      state.orders = [];
      state.lastPlacedOrderId = null;
      state.profile = emptyProfile;
    },
    setAuthError(state, action: PayloadAction<string | null>) {
      state.auth.authError = action.payload;
    },
    redeemCrumbs(state, action: PayloadAction<number>) {
      state.profile.crumbsBalance = Math.max(0, state.profile.crumbsBalance - action.payload);
      if (state.auth.uid) {
        void updateFirestoreUserProfile(state.auth.uid, {
          crumbsBalance: state.profile.crumbsBalance,
        }).catch(() => undefined);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStorefrontConfig.fulfilled, (state, action) => {
        state.config = action.payload;
        state.configLoaded = true;
      })
      .addCase(fetchStorefrontConfig.rejected, (state) => {
        state.configLoaded = true;
      })
      .addCase(signInWithGoogle.pending, (state) => {
        state.auth.signingIn = true;
        state.auth.authError = null;
        state.syncingAuth = true;
        state.authSyncError = null;
      })
      .addCase(signInWithGoogle.fulfilled, (state, action) => {
        state.auth.authReady = true;
        state.auth.signingIn = false;
        state.auth.isAuthenticated = true;
        state.auth.uid = action.payload.uid;
        state.auth.authError = null;
        state.syncingAuth = false;
        state.profile = action.payload.profile;
        state.orders = action.payload.orders;
      })
      .addCase(signInWithGoogle.rejected, (state, action) => {
        state.auth.signingIn = false;
        state.syncingAuth = false;
        state.auth.authError = action.payload || 'Unable to sign in with Google.';
        state.authSyncError = state.auth.authError;
      })
      .addCase(hydrateGoogleSession.pending, (state) => {
        state.syncingAuth = true;
      })
      .addCase(hydrateGoogleSession.fulfilled, (state, action) => {
        state.auth.authReady = true;
        state.auth.isAuthenticated = true;
        state.auth.uid = action.payload.uid;
        state.auth.authError = null;
        state.syncingAuth = false;
        state.profile = action.payload.profile;
        state.orders = action.payload.orders;
      })
      .addCase(hydrateGoogleSession.rejected, (state, action) => {
        state.auth.authReady = true;
        state.syncingAuth = false;
        state.authSyncError = action.payload || 'Unable to restore session.';
      })
      .addCase(signOutGoogleUser.fulfilled, (state) => {
        state.auth.authReady = true;
        state.auth.isAuthenticated = false;
        state.auth.uid = null;
        state.auth.authError = null;
        state.orders = [];
        state.lastPlacedOrderId = null;
        state.profile = emptyProfile;
      })
      .addCase(saveCustomerProfile.pending, (state) => {
        state.savingProfile = true;
      })
      .addCase(saveCustomerProfile.fulfilled, (state, action) => {
        state.savingProfile = false;
        const { phone, name, address, city, postalCode } = action.meta.arg;
        state.profile = {
          ...mergeCustomerIntoProfile(state.profile, action.payload.customer),
          name: name.trim(),
          phone: (phone || '').trim(),
          address: address.trim(),
          city: city.trim(),
          postalCode: postalCode.trim(),
        };
        if (Array.isArray(action.payload.orders)) {
          state.orders = action.payload.orders;
        }
      })
      .addCase(saveCustomerProfile.rejected, (state) => {
        state.savingProfile = false;
      })
      .addCase(fetchCustomerOrders.pending, (state) => {
        state.loadingOrders = true;
        state.ordersError = null;
      })
      .addCase(fetchCustomerOrders.fulfilled, (state, action) => {
        state.loadingOrders = false;
        state.orders = action.payload;
        state.profile.totalOrders = action.payload.length;
      })
      .addCase(fetchCustomerOrders.rejected, (state, action) => {
        state.loadingOrders = false;
        state.ordersError = action.payload || 'Unable to load orders.';
      })
      .addCase(refreshSingleOrder.fulfilled, (state, action) => {
        const updated = action.payload;
        const cleanId = updated.id.replace(/^#/, '').toLowerCase();
        const idx = state.orders.findIndex(
          (o) => o.id.replace(/^#/, '').toLowerCase() === cleanId
        );
        if (idx >= 0) {
          state.orders[idx] = updated;
        } else {
          state.orders.unshift(updated);
        }
      })
      .addCase(createStorefrontOrder.pending, (state) => {
        state.placingOrder = true;
      })
      .addCase(createStorefrontOrder.fulfilled, (state, action) => {
        state.placingOrder = false;
        const order = action.payload;
        state.orders.unshift(order);
        state.lastPlacedOrderId = order.id;
        state.profile.crumbsBalance += Math.round(order.total * 1.5);
        state.profile.totalOrders = (state.profile.totalOrders || 0) + 1;
        state.profile.lifetimeSpend = (state.profile.lifetimeSpend || 0) + order.total;
        state.profile.lastOrderDate = order.date;
        state.profile.phone = order.customerPhone || state.profile.phone;
        if (state.auth.uid) {
          void updateFirestoreUserProfile(state.auth.uid, {
            crumbsBalance: state.profile.crumbsBalance,
            totalOrders: state.profile.totalOrders,
            lifetimeSpend: state.profile.lifetimeSpend,
            lastOrderDate: state.profile.lastOrderDate,
          }).catch(() => undefined);
        }
      })
      .addCase(createStorefrontOrder.rejected, (state) => {
        state.placingOrder = false;
      })
      .addCase(fetchCommissions.fulfilled, (state, action) => {
        state.commissions = action.payload;
      })
      .addCase(submitCommissionInquiry.fulfilled, (state, action) => {
        state.commissions.unshift(action.payload);
      })
      .addCase(subscribeNewsletterApi.fulfilled, (state, action) => {
        state.newsletterSubscribed = true;
        state.newsletterEmail = action.payload;
      });
  },
});

export const { setAuthReadySignedOut, setAuthError, redeemCrumbs } = accountSlice.actions;

export default accountSlice.reducer;
