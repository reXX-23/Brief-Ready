import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: false },
    // Never replay OTP submissions on reconnect or retain them in the mutation cache.
    mutations: { retry: false, gcTime: 0, networkMode: 'always' },
  },
});
