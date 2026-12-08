import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const AuthContext = createContext(null);
const STORAGE_KEY = 'medislot_auth';

// Reads the "exp" claim of the JWT (seconds since 1970). Expired or unreadable token = invalid.
function getExpiry(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.exp ? payload.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

// Restore the session after a browser refresh, but never trust an expired token
function loadSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.token && getExpiry(saved.token) > Date.now()) return saved;
  } catch {
    // ignore corrupted storage
  }
  localStorage.removeItem(STORAGE_KEY);
  return { user: null, token: null };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession);
  const { user, token } = session;
  const role = user ? user.role : null;

  const login = useCallback((newUser, newToken) => {
    const next = { user: newUser, token: newToken };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSession(next);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setSession({ user: null, token: null });
  }, []);

  // Automatically log out the moment the token expires
  useEffect(() => {
    if (!token) return undefined;
    const msLeft = getExpiry(token) - Date.now();
    const timer = setTimeout(logout, Math.max(msLeft, 0));
    return () => clearTimeout(timer);
  }, [token, logout]);

  return <AuthContext.Provider value={{ user, token, role, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
