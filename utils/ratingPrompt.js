import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert, Linking } from "react-native";

const APP_STORE_ID = ""; // completează cu ID-ul App Store după publicare
const FIRST_LAUNCH_KEY = "firstLaunchDate";
const RATING_DONE_KEY = "ratingPromptDone";
const DAYS_BEFORE_PROMPT = 7;

export async function maybeShowRatingPrompt() {
  try {
    const done = await AsyncStorage.getItem(RATING_DONE_KEY);
    if (done) return;

    const firstLaunch = await AsyncStorage.getItem(FIRST_LAUNCH_KEY);
    const now = Date.now();

    if (!firstLaunch) {
      await AsyncStorage.setItem(FIRST_LAUNCH_KEY, String(now));
      return;
    }

    const daysPassed = (now - parseInt(firstLaunch)) / (1000 * 60 * 60 * 24);
    if (daysPassed < DAYS_BEFORE_PROMPT) return;

    await AsyncStorage.setItem(RATING_DONE_KEY, "true");

    Alert.alert(
      "Enjoying HabitTracker? 🌟",
      "It only takes a second and helps us a lot!",
      [
        { text: "Not now", style: "cancel" },
        {
          text: "Rate the app ⭐",
          onPress: () => {
            if (APP_STORE_ID) {
              Linking.openURL(
                `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`
              );
            }
          },
        },
      ]
    );
  } catch (_) {}
}
