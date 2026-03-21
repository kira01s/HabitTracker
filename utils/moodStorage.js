import AsyncStorage from "@react-native-async-storage/async-storage";

const getToday = () => new Date().toISOString().split("T")[0];

export const saveMood = async (emoji, value) => {
  const raw = await AsyncStorage.getItem("dailyMoods");
  const all = raw ? JSON.parse(raw) : [];

  all.push({
    emoji,
    value,
    date: getToday(),
    timestamp: Date.now(),
  });

  await AsyncStorage.setItem("dailyMoods", JSON.stringify(all));
};

export const getTodayMoods = async () => {
  const raw = await AsyncStorage.getItem("dailyMoods");
  const all = raw ? JSON.parse(raw) : [];
  return all.filter((m) => m.date === getToday());
};

// Removes the most recent today-entry matching the given emoji
export const removeMood = async (emoji) => {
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

  await AsyncStorage.setItem("dailyMoods", JSON.stringify(updated));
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
