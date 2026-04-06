import AsyncStorage from "@react-native-async-storage/async-storage";
import { onAuthStateChanged } from "firebase/auth";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  auth,
  firebaseDeleteAccount,
  firebaseLogin,
  firebaseLogout,
  firebaseReauthAndDelete,
  firebaseRegister,
} from "../services/firebase";
import { pullFromCloud } from "../services/firestoreSync";

const AuthContext = createContext(undefined);

// Wipes ALL AsyncStorage then restores language preference.
async function clearUserData(keepUserId = false) {
  try {
    const lang    = await AsyncStorage.getItem("appLanguage");
    const userId  = keepUserId ? await AsyncStorage.getItem("currentUserId") : null;
    const seenOB  = keepUserId ? await AsyncStorage.getItem("hasSeenOnboarding") : null;
    // Use getAllKeys + multiRemove instead of clear() to avoid iOS directory-removal errors
    const allKeys = await AsyncStorage.getAllKeys();
    if (allKeys.length > 0) {
      await AsyncStorage.multiRemove(allKeys);
    }
    const restores = [];
    if (lang)   restores.push(["appLanguage",        lang]);
    if (userId) restores.push(["currentUserId",      userId]);
    if (seenOB) restores.push(["hasSeenOnboarding",  seenOB]);
    if (restores.length > 0) await AsyncStorage.multiSet(restores);
  } catch (e) {
    console.log("clearUserData failed:", e);
  }
}

export function AuthProvider({ children }) {
  const [user, setUser]     = useState(null);
  const [loaded, setLoaded] = useState(false);
  const resetCallbackRef    = useRef(null);

  // Firebase Auth state listener — persists session automatically
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const prevId = await AsyncStorage.getItem("currentUserId").catch(() => null);
        const isNewSession = !prevId || prevId !== firebaseUser.uid;

        if (isNewSession) {
          // Different user switching in → wipe local data first
          if (prevId && prevId !== firebaseUser.uid) {
            await clearUserData(false);
          }
          // Restore this user's data from Firestore before rendering the app
          await pullFromCloud(firebaseUser.uid);
        }

        await AsyncStorage.setItem("currentUserId", firebaseUser.uid);
        setUser(firebaseUser);

        if (isNewSession) {
          try { resetCallbackRef.current?.(); } catch (_) {}
        }
      } else {
        setUser(null);
      }
      setLoaded(true);
    });
    return unsubscribe;
  }, []);

  // Email/password register
  const register = async (email, password) => {
    const firebaseUser = await firebaseRegister(email, password);
    const prevId = await AsyncStorage.getItem("currentUserId").catch(() => null);
    if (prevId && prevId !== firebaseUser.uid) {
      await clearUserData(false);
      try { resetCallbackRef.current?.(); } catch (_) {}
    }
    await AsyncStorage.setItem("currentUserId", firebaseUser.uid);
    setUser(firebaseUser);
    return firebaseUser;
  };

  // Email/password login
  const login = async (email, password) => {
    // Guest login (legacy — no Firebase)
    if (email === "guest") {
      const guestUser = { uid: "guest", guest: true, identifier: "guest" };
      const prevId = await AsyncStorage.getItem("currentUserId").catch(() => null);
      if (prevId && prevId !== "guest") {
        await clearUserData(false);
        try { resetCallbackRef.current?.(); } catch (_) {}
      }
      await AsyncStorage.setItem("currentUserId", "guest");
      setUser(guestUser);
      return guestUser;
    }

    const firebaseUser = await firebaseLogin(email, password);
    return firebaseUser;
    // onAuthStateChanged above will update the user state
  };

  const logout = async () => {
    if (user?.guest) {
      await clearUserData(true);
      try { resetCallbackRef.current?.(); } catch (_) {}
      setUser(null);
      return;
    }
    await clearUserData(true);
    try { resetCallbackRef.current?.(); } catch (_) {}
    await firebaseLogout();
    // onAuthStateChanged sets user to null
  };

  const deleteAccount = async () => {
    await clearUserData(false);
    try { resetCallbackRef.current?.(); } catch (_) {}
    if (!user?.guest) {
      try { await firebaseDeleteAccount(); } catch (_) {}
      try { await firebaseLogout(); } catch (_) {}
    }
    setUser(null);
  };

  /** Re-authenticates with password then wipes everything */
  const deleteAccountWithReauth = async (password) => {
    if (!user?.guest) {
      await firebaseReauthAndDelete(password); // throws on wrong password
    }
    await clearUserData(false);
    try { resetCallbackRef.current?.(); } catch (_) {}
    setUser(null);
  };

  const registerResetCallback = (fn) => {
    resetCallbackRef.current = typeof fn === "function" ? fn : null;
  };

  if (!loaded) return null;

  return (
    <AuthContext.Provider value={{ user, login, register, logout, deleteAccount, deleteAccountWithReauth, registerResetCallback }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
