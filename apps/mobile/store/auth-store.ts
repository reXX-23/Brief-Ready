import { create } from 'zustand';
import type { AuthSession } from '@/lib/api/auth';

type AuthState = {
  session: AuthSession | null;
  restored: boolean;
  pendingEmail: string;
  resendAt: number;
  testMode: boolean;
  codeSent: (email: string, testMode: boolean, waitSeconds?: number) => void;
  clearPending: () => void;
};

// Only the refresh token is persisted, by the auth service through SecureStore.
export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  restored: false,
  pendingEmail: '',
  resendAt: 0,
  testMode: false,
  codeSent: (pendingEmail, testMode, waitSeconds = 60) =>
    set({ pendingEmail, testMode, resendAt: Date.now() + waitSeconds * 1000 }),
  clearPending: () => set({ pendingEmail: '', resendAt: 0, testMode: false }),
}));
