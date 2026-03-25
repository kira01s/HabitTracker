import * as Notifications from "expo-notifications";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function requestNotificationPermissions() {
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    return status === "granted";
  } catch (_) {
    return false;
  }
}

export async function scheduleHabitReminder(habitKey, habitName, habitEmoji, hour, minute) {
  try {
    // Cancel existing before rescheduling
    await cancelHabitReminder(habitKey);

    const granted = await requestNotificationPermissions();
    if (!granted) return false;

    await Notifications.scheduleNotificationAsync({
      identifier: `habit_reminder_${habitKey}`,
      content: {
        title: `${habitEmoji} ${habitName}`,
        body: "Time for your daily habit! 💪",
        sound: true,
      },
      trigger: {
        hour,
        minute,
        repeats: true,
      },
    });
    return true;
  } catch (e) {
    console.log("Failed to schedule habit notification:", e);
    return false;
  }
}

export async function cancelHabitReminder(habitKey) {
  try {
    await Notifications.cancelScheduledNotificationAsync(`habit_reminder_${habitKey}`);
  } catch (_) {}
}
