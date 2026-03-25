import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useRef, useState } from "react";

const AUTH_KEY = "loggedInUser";
const AuthContext = createContext(undefined);

// Wipes ALL AsyncStorage then restores language preference.
// currentUserId is preserved only when keepUserId=true (logout case),
// so the next login can detect a user change.
async function clearUserData(keepUserId = false) {
  try {
    const lang   = await AsyncStorage.getItem("appLanguage");
    const userId = keepUserId ? await AsyncStorage.getItem("currentUserId") : null;
    await AsyncStorage.clear();
    const restores = [];
    if (lang)   restores.push(["appLanguage",   lang]);
    if (userId) restores.push(["currentUserId", userId]);
    if (restores.length > 0) await AsyncStorage.multiSet(restores);
  } catch (e) {
    console.log("clearUserData failed:", e);
  }
}

export function AuthProvider({ children }) {
  const [user, setUser]     = useState(null);
  const [loaded, setLoaded] = useState(false);
  const resetCallbackRef    = useRef(null);   // resets in-memory state only

  // Load persisted user on startup
  useEffect(() => {
    AsyncStorage.getItem(AUTH_KEY)
      .then((val) => { if (val) setUser(JSON.parse(val)); })
      .finally(() => setLoaded(true));
  }, []);

  const login = async (userData) => {
    const newId  = userData.identifier || userData.id || "guest";
    const prevId = await AsyncStorage.getItem("currentUserId").catch(() => null);

    if (prevId !== newId) {
      // Different user — nuke all stored data
      await clearUserData(false);
      try { resetCallbackRef.current?.(); } catch (_) {}   // reset in-memory habits
    }

    await AsyncStorage.setItem("currentUserId", newId);
    setUser(userData);
    AsyncStorage.setItem(AUTH_KEY, JSON.stringify(userData));
  };

  const logout = async () => {
    // Clear all user data; keep appLanguage + currentUserId so next
    // login can detect a user change even if the app was killed between sessions.
    await clearUserData(true);
    try { resetCallbackRef.current?.(); } catch (_) {}
    setUser(null);
  };

  const deleteAccount = async () => {
    // Wipes everything — language is kept so the app doesn't feel broken.
    await clearUserData(false);
    try { resetCallbackRef.current?.(); } catch (_) {}
    setUser(null);
  };

  const registerResetCallback = (fn) => {
    resetCallbackRef.current = typeof fn === "function" ? fn : null;
  };

  if (!loaded) return null;

  return (
    <AuthContext.Provider value={{ user, login, logout, deleteAccount, registerResetCallback }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
