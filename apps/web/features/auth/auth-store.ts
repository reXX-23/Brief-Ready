import { createStore } from "zustand/vanilla";
import { createJSONStorage, persist } from "zustand/middleware";

type AuthUiState = {
  pendingEmail: string;
  pendingTestMode: boolean;
  resendAvailableAt: number;
  notice: string | null;
  setPendingEmail: (email: string) => void;
  codeSent: (email: string, testMode?: boolean) => void;
  deferRetry: (seconds: number) => void;
  setNotice: (notice: string | null) => void;
  clear: () => void;
};

// Only the pending email survives a reload, in this tab. Never persist credentials or tokens.
export function createAuthUiStore() {
  return createStore<AuthUiState>()(persist((set) => ({
    pendingEmail: "",
    pendingTestMode: false,
    resendAvailableAt: 0,
    notice: null,
    setPendingEmail: (pendingEmail) => set({ pendingEmail }),
    codeSent: (pendingEmail, pendingTestMode = false) => set({ pendingEmail, pendingTestMode,
      resendAvailableAt: pendingTestMode ? 0 : Date.now() + 60_000 }),
    deferRetry: (seconds) => set({ resendAvailableAt: Date.now() + seconds * 1000 }),
    setNotice: (notice) => set({ notice }),
    clear: () => set({ pendingEmail: "", pendingTestMode: false, resendAvailableAt: 0, notice: null }),
  }), {
    name: "briefready-auth-ui",
    storage: createJSONStorage(() => sessionStorage),
    partialize: (state) => ({ pendingEmail: state.pendingEmail, pendingTestMode: state.pendingTestMode,
      resendAvailableAt: state.resendAvailableAt }),
    skipHydration: true,
  }));
}
