import AsyncStorage from "@react-native-async-storage/async-storage";
import { registerWidgetTaskHandler } from "react-native-android-widget";
import { HabitWidget } from "./HabitWidget";

const TODAY = new Date().toDateString();
const TODAY_ISO = new Date().toISOString().split("T")[0];

// ── Read widget data from AsyncStorage ────────────────────────
async function getWidgetData() {
  try {
    const habitsRaw = await AsyncStorage.getItem("selectedHabits");
    const habits = habitsRaw ? JSON.parse(habitsRaw) : [];

    const moodRaw = await AsyncStorage.getItem("dailyMoods");
    const moods = moodRaw ? JSON.parse(moodRaw) : [];
    const todayMoods = moods.filter((m: any) => m.date === TODAY_ISO);
    const todayMoodEmoji =
      todayMoods.length > 0
        ? todayMoods[todayMoods.length - 1].emoji
        : undefined;

    const doneCount = habits.filter(
      (h: any) => h.lastCompletedDate === TODAY
    ).length;

    return {
      habits,
      doneCount,
      totalCount: habits.length,
      todayMoodEmoji,
    };
  } catch {
    return { habits: [], doneCount: 0, totalCount: 0, todayMoodEmoji: undefined };
  }
}

// ── Complete a habit directly from the widget ─────────────────
async function completeHabitFromWidget(habitId: string) {
  try {
    const habitsRaw = await AsyncStorage.getItem("selectedHabits");
    const habits: any[] = habitsRaw ? JSON.parse(habitsRaw) : [];

    const updated = habits.map((h) => {
      const id = h.id ?? h.name;
      if (id !== habitId) return h;
      if (h.lastCompletedDate === TODAY) return h; // already done today
      return {
        ...h,
        streak: (h.streak ?? 0) + 1,
        daysLeft: Math.max((h.daysLeft ?? 1) - 1, 0),
        lastCompletedDate: TODAY,
      };
    });

    await AsyncStorage.setItem("selectedHabits", JSON.stringify(updated));

    // Update calendarLog
    const done = updated.filter((h) => h.lastCompletedDate === TODAY).length;
    const total = updated.length;
    const logRaw = await AsyncStorage.getItem("calendarLog");
    const log = logRaw ? JSON.parse(logRaw) : {};
    log[TODAY] = { done, total };
    await AsyncStorage.setItem("calendarLog", JSON.stringify(log));
  } catch (e) {
    console.log("completeHabitFromWidget failed:", e);
  }
}

// ── Register the headless task handler ───────────────────────
registerWidgetTaskHandler(async ({ widgetAction, clickAction, clickActionData, renderWidget }) => {
  if (widgetAction === "WIDGET_DELETED") return;

  // Handle habit completion tap
  if (clickAction === "COMPLETE_HABIT" && clickActionData?.habitId) {
    await completeHabitFromWidget(String(clickActionData.habitId));
  }

  // Render updated widget
  const data = await getWidgetData();
  renderWidget(<HabitWidget {...data} />);
});
