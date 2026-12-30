import { QueryClient } from '@tanstack/svelte-query';
import { DATA_TTL_MS } from './constants';

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			staleTime: DATA_TTL_MS,
			gcTime: 30 * 60 * 1000,
			retry: 1,
			retryDelay: 1200,
			refetchOnWindowFocus: false,
			refetchOnReconnect: false
		}
	}
});
