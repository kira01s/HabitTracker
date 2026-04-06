import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";

// Keys synced as raw strings (same format as AsyncStorage)
const SYNC_KEYS = [
  "selectedHabits",
  "calendarLog",
  "dailyMoods",
  "userHealthData",
  "sleepData",
  "waterData",
  "waterGoal",
  "smokingData",
  "cycleData",
  "calorieGoal",
  "userXP",
  "userStreak",
  "userNickname",
];

// Push a single key to Firestore (fire-and-forget safe)
export async function pushToCloud(uid, key, rawValue) {
  if (!uid || uid === "guest") return;
  try {
    await setDoc(doc(db, "users", uid), { [key]: rawValue ?? null }, { merge: true });
  } catch (e) {
    console.log("pushToCloud failed:", key, e?.message);
  }
}

// Collect all habit_log_* from AsyncStorage and push as a single map
export async function syncHabitLogs(uid) {
  if (!uid || uid === "guest") return;
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const logKeys = allKeys.filter((k) => k.startsWith("habit_log_"));
    if (logKeys.length === 0) return;
    const pairs = await AsyncStorage.multiGet(logKeys);
    const habitLogs = {};
    for (const [k, v] of pairs) {
      if (v != null) habitLogs[k] = v;
    }
    await setDoc(doc(db, "users", uid), { habitLogs }, { merge: true });
  } catch (e) {
    console.log("syncHabitLogs failed:", e?.message);
  }
}

// Pull all user data from Firestore and restore into AsyncStorage
export async function pullFromCloud(uid) {
  if (!uid || uid === "guest") return;
  try {
    const snap = await getDoc(doc(db, "users", uid));
    if (!snap.exists()) return;
    const data = snap.data();

    const restores = [];

    for (const key of SYNC_KEYS) {
      if (data[key] != null) {
        restores.push([key, String(data[key])]);
      }
    }

    // Restore individual habit_log_* keys from the habitLogs map
    if (data.habitLogs && typeof data.habitLogs === "object") {
      for (const [logKey, logVal] of Object.entries(data.habitLogs)) {
        if (logVal != null) restores.push([logKey, String(logVal)]);
      }
    }

    if (restores.length > 0) {
      await AsyncStorage.multiSet(restores);
    }
  } catch (e) {
    // Silently ignore — expected when device is offline
  }
}
