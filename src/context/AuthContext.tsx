import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth, triggerGoogleSignIn, type SignInOutcome } from '../lib/firebase';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn: () => Promise<SignInOutcome>;
  logout: () => Promise<void>;
  ensureSignedIn: () => Promise<User | null>;
  authNotice: { message: string; needsExternalBrowser?: boolean } | null;
  clearAuthNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<{
    message: string;
    needsExternalBrowser?: boolean;
  } | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsub;
  }, []);

  const signIn = async (): Promise<SignInOutcome> => {
    setAuthNotice(null);
    const res = await triggerGoogleSignIn();
    if (!res.ok && res.message) {
      setAuthNotice({
        message: res.message,
        needsExternalBrowser: res.needsExternalBrowser,
      });
    }
    return res;
  };

  const ensureSignedIn = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    const res = await signIn();
    if (!res.ok) return null;
    return auth.currentUser;
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signIn,
        logout,
        ensureSignedIn,
        authNotice,
        clearAuthNotice: () => setAuthNotice(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng trong AuthProvider');
  return ctx;
}
