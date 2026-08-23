import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";

import { AuthApi } from "@/src/api";
import { setToken, clearToken, getToken } from "@/src/api/client";
import { User } from "@/src/types";

// Required on mobile so the auth browser session completes.
WebBrowser.maybeCompleteAuthSession();

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  loginWithGoogle: () => Promise<void>;
  requestOtp: (mobile: string) => Promise<{ dev_mode: boolean; dev_otp?: string }>;
  verifyOtp: (mobile: string, otp: string) => Promise<void>;
  adminLogin: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User | null) => void;
}

const AuthContext = createContext<AuthContextValue>({} as AuthContextValue);
export const useAuth = () => useContext(AuthContext);

function extractSessionId(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(/[?#&]session_id=([^&#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const processed = useRef<Set<string>>(new Set());

  const processSessionId = useCallback(async (sessionId: string) => {
    if (!sessionId || processed.current.has(sessionId)) return;
    processed.current.add(sessionId);
    try {
      const res = await AuthApi.googleSession(sessionId);
      await setToken(res.session_token);
      setUser(res.user);
    } catch (e) {
      // swallow — UI stays on login
    }
  }, []);

  // Bootstrap: process any pending session_id first, then existing token.
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (Platform.OS === "web") {
          const hash = window.location.hash || "";
          const search = window.location.search || "";
          const sid = extractSessionId(hash) || extractSessionId(search);
          if (sid) {
            await processSessionId(sid);
            // clean the url after success
            window.history.replaceState(window.history.state, "", window.location.pathname);
          }
        } else {
          const initial = await Linking.getInitialURL();
          const sid = extractSessionId(initial);
          if (sid) await processSessionId(sid);
        }

        if (!user) {
          const token = await getToken();
          if (token) {
            try {
              const me = await AuthApi.me();
              if (mounted) setUser(me.user);
            } catch {
              await clearToken();
            }
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    const sub = Linking.addEventListener("url", ({ url }) => {
      const sid = extractSessionId(url);
      if (sid) processSessionId(sid);
    });
    return () => {
      mounted = false;
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const redirectUrl =
      Platform.OS === "web" ? window.location.origin + "/" : Linking.createURL("");
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;

    if (Platform.OS === "web") {
      window.location.href = authUrl;
      return;
    }

    let capturedUrl: string | null = null;
    const sub = Linking.addEventListener("url", ({ url }) => {
      if (!capturedUrl) capturedUrl = url;
    });
    try {
      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
      let url: string | null = null;
      if (result.type === "success" && (result as any).url) url = (result as any).url;
      if (!url) url = capturedUrl;
      if (!url) url = await Linking.getInitialURL();
      const sid = extractSessionId(url);
      if (sid) await processSessionId(sid);
    } finally {
      sub.remove();
    }
  }, [processSessionId]);

  const requestOtp = useCallback(async (mobile: string) => {
    const res = await AuthApi.requestOtp(mobile);
    return { dev_mode: res.dev_mode, dev_otp: res.dev_otp };
  }, []);

  const verifyOtp = useCallback(async (mobile: string, otp: string) => {
    const res = await AuthApi.verifyOtp(mobile, otp);
    await setToken(res.session_token);
    setUser(res.user);
  }, []);

  const adminLogin = useCallback(async (email: string, password: string) => {
    const res = await AuthApi.adminLogin(email, password);
    await setToken(res.session_token);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await AuthApi.logout();
    } catch {}
    await clearToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin: user?.role === "admin",
        loginWithGoogle,
        requestOtp,
        verifyOtp,
        adminLogin,
        logout,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
