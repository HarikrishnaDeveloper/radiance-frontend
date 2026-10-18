import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { PropsWithChildren } from 'react';

import { api, ApiError, setUnauthorizedHandler } from '@/lib/api-client';
import type { AuthResponse, AuthUser } from '@/types/api';

const ACCESS_TOKEN_KEY = 'radiance_access_token';
const REFRESH_TOKEN_KEY = 'radiance_refresh_token';

type AuthStatus = 'loading' | 'signedIn' | 'signedOut';

type AuthContextValue = {
  status: AuthStatus;
  token: string | null;
  user: AuthUser | null;
  login: (username: string, password: string) => Promise<void>;
  requestOtp: (phone: string) => Promise<void>;
  verifyOtp: (phone: string, code: string) => Promise<AuthUser>;
  completeProfile: (details: {
    fullName?: string;
    name?: string;
    email?: string;
    targetExam?: string;
    preparationLevel?: string;
    targetAttempt?: string | null;
    preparationFocus?: string;
    state?: string;
    referralSource?: string;
    preparationDuration?: string;
    dateOfBirth?: string;
    password?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  /** Re-fetches /auth/me — call after a payment completes so `user.isPremium` reflects it immediately. */
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function persistSession(result: AuthResponse) {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, result.accessToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, result.refreshToken);
}

async function clearSession() {
  try {
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  } catch {
    // Secure storage is unavailable on this platform/build — nothing to clear.
  }
}

async function withTimeout<T>(promise: Promise<T>, ms = 2500): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('Auth init timeout')), ms)),
  ]);
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [token, setToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      let storedAccessToken: string | null = null;
      let storedRefreshToken: string | null = null;
      try {
        storedAccessToken = await withTimeout(SecureStore.getItemAsync(ACCESS_TOKEN_KEY), 1500);
        storedRefreshToken = await withTimeout(SecureStore.getItemAsync(REFRESH_TOKEN_KEY), 1500);
      } catch {
        // Secure storage is unavailable or timed out — treat as no session.
      }

      if (!storedAccessToken || !storedRefreshToken) {
        if (mounted) {
          await clearSession();
          setStatus('signedOut');
        }
        return;
      }

      try {
        const me = await withTimeout(api.me(storedAccessToken), 2500);
        if (mounted) {
          setToken(storedAccessToken);
          setRefreshToken(storedRefreshToken);
          setUser(me);
          setStatus('signedIn');
        }
        return;
      } catch {
        // Access token expired/network timeout — fall through to refresh attempt
      }

      try {
        const rotated = await withTimeout(api.refresh(storedRefreshToken), 2500);
        const me = await withTimeout(api.me(rotated.accessToken), 2500);
        await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, rotated.accessToken);
        await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, rotated.refreshToken);
        if (mounted) {
          setToken(rotated.accessToken);
          setRefreshToken(rotated.refreshToken);
          setUser(me);
          setStatus('signedIn');
        }
      } catch {
        if (mounted) {
          await clearSession();
          setStatus('signedOut');
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const applySession = useCallback(async (result: AuthResponse) => {
    await persistSession(result);
    setToken(result.accessToken);
    setRefreshToken(result.refreshToken);
    setUser(result.user);
    setStatus('signedIn');
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const result = await api.login(username, password);
      await applySession(result);
    },
    [applySession]
  );

  const requestOtp = useCallback(async (phone: string) => {
    await api.requestOtp(phone);
  }, []);

  const verifyOtp = useCallback(
    async (phone: string, code: string) => {
      const result = await api.verifyOtp(phone, code);
      await applySession(result);
      return result.user;
    },
    [applySession]
  );

  const completeProfile = useCallback(
    async (details: {
      fullName?: string;
      name?: string;
      email?: string;
      targetExam?: string;
      preparationLevel?: string;
      targetAttempt?: string | null;
      preparationFocus?: string;
      state?: string;
      referralSource?: string;
      preparationDuration?: string;
      dateOfBirth?: string;
      password?: string;
    }) => {
      if (!token) throw new Error('Not signed in');
      const finalDetails = {
        ...details,
        fullName: details.fullName ?? details.name ?? '',
      };
      const result = await api.updateProfile(token, finalDetails);
      await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, result.accessToken);
      setToken(result.accessToken);
      setUser(result.user);
    },
    [token]
  );

  const refreshUser = useCallback(async () => {
    if (!token) return;
    const me = await api.me(token);
    setUser(me);
  }, [token]);

  // Lets the API client renew an expired access token mid-session (see
  // setUnauthorizedHandler). A ref keeps the handler pointing at the latest
  // refresh token without re-registering on every rotation.
  const refreshTokenRef = useRef(refreshToken);
  useEffect(() => {
    refreshTokenRef.current = refreshToken;
  }, [refreshToken]);

  useEffect(() => {
    setUnauthorizedHandler(async () => {
      const current = refreshTokenRef.current;
      if (!current) return null;
      try {
        const rotated = await api.refresh(current);
        await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, rotated.accessToken);
        await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, rotated.refreshToken);
        refreshTokenRef.current = rotated.refreshToken;
        setToken(rotated.accessToken);
        setRefreshToken(rotated.refreshToken);
        return rotated.accessToken;
      } catch (e) {
        // Refresh token expired or revoked: the session is over.
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          api.clearAllCache();
          await clearSession();
          setToken(null);
          setRefreshToken(null);
          setUser(null);
          setStatus('signedOut');
        }
        return null;
      }
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const logout = useCallback(async () => {
    if (refreshToken) {
      await api.logout(refreshToken).catch(() => undefined);
    }
    api.clearAllCache();
    await clearSession();
    setToken(null);
    setRefreshToken(null);
    setUser(null);
    setStatus('signedOut');
  }, [refreshToken]);

  const value = useMemo(
    () => ({ status, token, user, login, requestOtp, verifyOtp, completeProfile, logout, refreshUser }),
    [status, token, user, login, requestOtp, verifyOtp, completeProfile, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

export { ApiError };
