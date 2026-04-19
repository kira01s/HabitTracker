import AsyncStorage from "@react-native-async-storage/async-storage";
import { pushToCloud } from "../services/firestoreSync";
import { updateHabitWidget } from "../widgets/widgetUpdater";

const getToday = () => new Date().toISOString().split("T")[0];

const MAX_MOODS_PER_DAY = 5;

export const saveMood = async (emoji, value, uid, isPremium = false) => {
  const raw = await AsyncStorage.getItem("dailyMoods");
  const all = raw ? JSON.parse(raw) : [];

  const today = getToday();
  if (!isPremium) {
    const todayCount = all.filter((m) => m.date === today).length;
    if (todayCount >= MAX_MOODS_PER_DAY) return false;
  }

  all.push({
    emoji,
    value,
    date: getToday(),
    timestamp: Date.now(),
  });

  const serialized = JSON.stringify(all);
  await AsyncStorage.setItem("dailyMoods", serialized);
  pushToCloud(uid, "dailyMoods", serialized).catch(() => {});
  updateHabitWidget().catch(() => {});
  return true;
};

export const getTodayMoods = async () => {
  const raw = await AsyncStorage.getItem("dailyMoods");
  const all = raw ? JSON.parse(raw) : [];
  return all.filter((m) => m.date === getToday());
};

// Removes the most recent today-entry matching the given emoji
export const removeMood = async (emoji, uid) => {
  const raw = await AsyncStorage.getItem("dailyMoods");
  const all = raw ? JSON.parse(raw) : [];
  const today = getToday();

  // Find the last entry with this emoji from today and remove it
  let removed = false;
  const updated = all.reduceRight((acc, entry) => {
    if (!removed && entry.emoji === emoji && entry.date === today) {
      removed = true; // skip this one (remove it)
    } else {
      acc.unshift(entry);
    }
    return acc;
  }, []);

  const serialized = JSON.stringify(updated);
  await AsyncStorage.setItem("dailyMoods", serialized);
  if (removed) pushToCloud(uid, "dailyMoods", serialized).catch(() => {});
  return removed;
};

// Returns { "2026-03-21": { moods: ["😊","🤩"], count: 2 }, ... }
export const getMoods = async () => {
  const raw = await AsyncStorage.getItem("dailyMoods");
  const all = raw ? JSON.parse(raw) : [];

  return all.reduce((acc, m) => {
    if (!acc[m.date]) acc[m.date] = { moods: [], count: 0 };
    acc[m.date].moods.push(m.emoji);
    acc[m.date].count += 1;
    return acc;
  }, {});
};
