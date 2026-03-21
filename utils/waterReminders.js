import * as Notifications from "expo-notifications";

export async function scheduleWaterReminder(hours) {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();

    const seconds = hours * 60 * 60;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: "💧 Drink water",
        body: "Stay hydrated!",
      },
      trigger: {
        seconds: seconds,
        repeats: true,
      },
    });
  } catch (e) {
    console.log("Notifications not available:", e);
  }
}
