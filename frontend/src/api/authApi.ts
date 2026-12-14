import { API_ENDPOINTS } from './endpoints';
import { browserRequest } from './browser';
import { ApiError, parseApiPayload, type ApiEnvelope } from './response';

export type UserRole = 'admin' | 'member';

export interface UserInfo {
  username: string;
  provider: string;
  role: UserRole;
  avatar_url?: string;
  display_name?: string;
}

interface VerifyResponse {
  valid: boolean;
}

interface ExchangeResponse {
  token: string;
  user: UserInfo;
  redirect_to?: string;
}

async function requestJson<T>(endpoint: string, init: RequestInit): Promise<T> {
  const response = await fetch(endpoint, init);
  const payload = (await response.json().catch(() => ({ message: response.statusText }))) as ApiEnvelope<T>;
  return parseApiPayload<T>(payload, {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
  });
}

export const authApi = {
  logout: () => browserRequest<void>(API_ENDPOINTS.ADMIN.LOGOUT, { method: 'POST' }),
  verify: (token: string) => browserRequest<VerifyResponse>(API_ENDPOINTS.ADMIN.VERIFY(), {
    headers: { Authorization: `Bearer ${token}` },
    credentials: 'include',
    noAuth: true,
  }),
  buildGithubAuthorizeUrl: (redirectTo?: string): string => {
    const base = API_ENDPOINTS.AUTH.GITHUB_AUTHORIZE;
    if (!redirectTo) return base;
    return `${base}?redirect_to=${encodeURIComponent(redirectTo)}`;
  },
  exchange: (code: string): Promise<ExchangeResponse> =>
    requestJson<ExchangeResponse>(API_ENDPOINTS.AUTH.EXCHANGE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    }),
  me: async (): Promise<UserInfo | null> => {
    if (typeof window === 'undefined') return null;
    const token = window.localStorage.getItem('token');
    if (!token) return null;
    try {
      return await requestJson<UserInfo>(API_ENDPOINTS.AUTH.ME, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
};
