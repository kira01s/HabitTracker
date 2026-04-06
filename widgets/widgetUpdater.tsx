import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { requestWidgetUpdate } from "react-native-android-widget";
import { HabitWidget } from "./HabitWidget";

const TODAY = new Date().toDateString();
const TODAY_ISO = new Date().toISOString().split("T")[0];

// Called from HabitContext and moodStorage after any data change
export async function updateHabitWidget() {
  if (Platform.OS !== "android") return;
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

    await requestWidgetUpdate({
      widgetName: "HabitWidget",
      renderWidget: () => (
        <HabitWidget
          habits={habits}
          doneCount={doneCount}
          totalCount={habits.length}
          todayMoodEmoji={todayMoodEmoji}
        />
      ),
      widgetNotFound: () => {},
    });
  } catch (_) {
    // Widget not added to home screen — silently ignore
  }
}
