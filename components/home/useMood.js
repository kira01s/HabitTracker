import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

const TODAY = new Date().toDateString();

export function useMood() {
  const [mood, setMoodState] = useState(null);
  useEffect(() => {
    AsyncStorage.getItem("dailyMood")
      .then((val) => {
        if (!val) return;
        const d = JSON.parse(val);
        if (d.date === TODAY) setMoodState(d.mood);
      })
      .catch(() => {});
  }, []);
  const setMood = (v) => {
    setMoodState(v);
    AsyncStorage.setItem(
      "dailyMood",
      JSON.stringify({ mood: v, date: TODAY }),
    ).catch(() => {});
  };
  return { mood, setMood };
}
