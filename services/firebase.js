import AsyncStorage from "@react-native-async-storage/async-storage";
import { initializeApp } from "firebase/app";
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  getReactNativePersistence,
  initializeAuth,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyB6WUrVBsuk7HWvhzEj7ZkuSkJLAIXq1c0",
  authDomain: "habittracker-774f2.firebaseapp.com",
  projectId: "habittracker-774f2",
  storageBucket: "habittracker-774f2.firebasestorage.app",
  messagingSenderId: "778739594055",
  appId: "1:778739594055:web:a1064c40fc37e407051262",
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

export const db = getFirestore(app);

// ── Auth helpers ──────────────────────────────────────────────

export async function firebaseRegister(email, password, displayName) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName) {
    await updateProfile(cred.user, { displayName });
  }
  return cred.user;
}

export async function firebaseLogin(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function firebaseLogout() {
  await signOut(auth);
}

export async function firebaseDeleteAccount() {
  const user = auth.currentUser;
  if (user) await deleteUser(user);
}

/** Re-authenticates with password, then deletes the account */
export async function firebaseReauthAndDelete(password) {
  const user = auth.currentUser;
  if (!user || !user.email) throw new Error("no-user");
  const credential = EmailAuthProvider.credential(user.email, password);
  await reauthenticateWithCredential(user, credential);
  await deleteUser(user);
}

export async function firebaseForgotPassword(email) {
  await sendPasswordResetEmail(auth, email);
}

// ── Nickname helpers ───────────────────────────────────────────

/** Returns true if the nickname is not yet taken */
export async function checkNicknameAvailable(nickname) {
  const snap = await getDoc(doc(db, "nicknames", nickname.toLowerCase()));
  return !snap.exists();
}

/** Saves nickname → {uid, email} mapping so login-by-nickname works */
export async function saveNicknameMapping(nickname, uid, email) {
  await setDoc(doc(db, "nicknames", nickname.toLowerCase()), { uid, email });
}

/** Returns the email for a given nickname, or null if not found */
export async function getEmailByNickname(nickname) {
  const snap = await getDoc(doc(db, "nicknames", nickname.toLowerCase()));
  if (!snap.exists()) return null;
  return snap.data().email ?? null;
}
