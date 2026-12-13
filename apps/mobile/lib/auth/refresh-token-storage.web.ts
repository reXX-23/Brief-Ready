const KEY = 'briefready.auth.refresh.v1';
export const refreshTokenStorage = {
  get: async () => (typeof window === 'undefined' ? null : window.sessionStorage.getItem(KEY)),
  set: async (token: string) => {
    window.sessionStorage.setItem(KEY, token);
  },
  remove: async () => {
    window.sessionStorage.removeItem(KEY);
  },
};
