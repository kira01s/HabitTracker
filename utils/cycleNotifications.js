import * as Notifications from "expo-notifications";
import { getCyclePhase } from "./cycleCalculations";

export async function checkCycleNotification(lastPeriodDate) {
  const phase = getCyclePhase(lastPeriodDate);

  let title = "";
  let body = "";

  switch (phase) {
    case "Ovulation":
      title = "🌸 Ovulation phase";
      body = "High energy expected today. Great time for workouts.";
      break;

    case "Luteal":
      title = "🍫 Luteal phase";
      body = "Cravings are normal. Focus on balanced meals.";
      break;

    case "Follicular":
      title = "⚡ Energy rising";
      body = "Great time to start new habits and workouts.";
      break;

    case "Menstrual":
      title = "🌙 Menstrual phase";
      body = "Your body needs rest. Light activity recommended.";
      break;
  }

  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: null,
    });
  } catch (e) {
    console.log("Notifications not available:", e);
  }
}
