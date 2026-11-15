import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { IMAGES, INITIAL_ORDERS } from '../data/catalog';
import { OrderRecord, UserProfile } from '../types';

export interface CustomCommission {
  id: string;
  eventType: string;
  tiers: number;
  guests: number;
  palette: string;
  flavour: string;
  eventDate: string;
  estimatedTotal: number;
  notes: string;
  submittedAt: string;
}

interface AuthSession {
  isAuthenticated: boolean;
  countryCode: string;
  pendingPhone: string;
  generatedOtp: string;
  otpSentAt: number | null;
  otpError: string | null;
}

interface AccountState {
  auth: AuthSession;
  profile: UserProfile;
  orders: OrderRecord[];
  lastPlacedOrderId: string | null;
  newsletterSubscribed: boolean;
  newsletterEmail: string;
  commissions: CustomCommission[];
}

const initialState: AccountState = {
  auth: {
    isAuthenticated: false,
    countryCode: '+1',
    pendingPhone: '',
    generatedOtp: '',
    otpSentAt: null,
    otpError: null,
  },
  profile: {
    name: 'Sonali Sharma',
    email: 'sonali.cakes@example.com',
    phone: '+1 9876543210',
    address: '123 Artisan Way, Suite 400',
    city: 'New York',
    postalCode: '10001',
    memberSince: 'November 2023',
    crumbsBalance: 450,
    avatar: IMAGES.profileAvatar,
  },
  orders: INITIAL_ORDERS,
  lastPlacedOrderId: INITIAL_ORDERS[0].id,
  newsletterSubscribed: false,
  newsletterEmail: '',
  commissions: [],
};

const accountSlice = createSlice({
  name: 'account',
  initialState,
  reducers: {
    requestOtp(state, action: PayloadAction<{ countryCode: string; phone: string }>) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      state.auth.countryCode = action.payload.countryCode;
      state.auth.pendingPhone = action.payload.phone.replace(/\D/g, '');
      state.auth.generatedOtp = code;
      state.auth.otpSentAt = Date.now();
      state.auth.otpError = null;
    },
    verifyOtpSuccess(state) {
      state.auth.isAuthenticated = true;
      state.auth.otpError = null;
      if (state.auth.pendingPhone) {
        state.profile.phone = `${state.auth.countryCode} ${state.auth.pendingPhone}`;
      }
      state.auth.generatedOtp = '';
    },
    setOtpError(state, action: PayloadAction<string | null>) {
      state.auth.otpError = action.payload;
    },
    logout(state) {
      state.auth.isAuthenticated = false;
      state.auth.generatedOtp = '';
      state.auth.otpError = null;
    },
    updateProfile(state, action: PayloadAction<Partial<UserProfile>>) {
      state.profile = { ...state.profile, ...action.payload };
    },
    placeOrder(state, action: PayloadAction<OrderRecord>) {
      state.orders.unshift(action.payload);
      state.lastPlacedOrderId = action.payload.id;
      state.profile.crumbsBalance += Math.round(action.payload.total * 1.5);
    },
    advanceOrderStage(state, action: PayloadAction<string>) {
      const order = state.orders.find((o) => o.id === action.payload);
      if (!order || order.trackingStageIndex >= 4) return;
      const nextIdx = order.trackingStageIndex + 1;
      order.trackingStageIndex = nextIdx;
      const nowTime = new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const updatedTimestamps = [...order.stageTimestamps];
      updatedTimestamps[nextIdx] = nowTime;
      order.stageTimestamps = updatedTimestamps;
      if (nextIdx === 3) {
        order.status = 'Out for Delivery';
      } else if (nextIdx >= 4) {
        order.status = 'Delivered';
      } else {
        order.status = 'Processing';
      }
    },
    redeemCrumbs(state, action: PayloadAction<number>) {
      if (state.profile.crumbsBalance >= action.payload) {
        state.profile.crumbsBalance -= action.payload;
      }
    },
    subscribeNewsletter(state, action: PayloadAction<string>) {
      state.newsletterSubscribed = true;
      state.newsletterEmail = action.payload;
    },
    submitCommission(state, action: PayloadAction<CustomCommission>) {
      state.commissions.unshift(action.payload);
    },
  },
});

export const {
  requestOtp,
  verifyOtpSuccess,
  setOtpError,
  logout,
  updateProfile,
  placeOrder,
  advanceOrderStage,
  redeemCrumbs,
  subscribeNewsletter,
  submitCommission,
} = accountSlice.actions;
export default accountSlice.reducer;
