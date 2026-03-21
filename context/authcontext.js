import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useRef, useState } from "react";

const AUTH_KEY = "loggedInUser";
const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const resetCallbackRef = useRef(null);

  // Încarcă userul persistat la pornire
  useEffect(() => {
    AsyncStorage.getItem(AUTH_KEY)
      .then((val) => {
        if (val) setUser(JSON.parse(val));
      })
      .finally(() => setLoaded(true));
  }, []);

  const login = (userData) => {
    try {
      resetCallbackRef.current?.();
    } catch (e) {}
    setUser(userData);
    AsyncStorage.setItem(AUTH_KEY, JSON.stringify(userData));
  };

  const logout = async () => {
    try {
      await resetCallbackRef.current?.();
    } catch (e) {}
    setUser(null);
    AsyncStorage.removeItem(AUTH_KEY);
  };

  const registerResetCallback = (fn) => {
    resetCallbackRef.current = typeof fn === "function" ? fn : null;
  };

  if (!loaded) return null;

  return (
    <AuthContext.Provider value={{ user, login, logout, registerResetCallback }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
