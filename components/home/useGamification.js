import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";

const TODAY = new Date().toDateString();

const LEVEL_XP = [0, 100, 250, 500, 800, 1200, 1700, 2300, 3000, 4000, 5500];
const RANKS = [
  "Beginner",
  "Explorer",
  "Challenger",
  "Warrior",
  "Hero",
  "Champion",
  "Legend",
  "Master",
  "Elite",
  "Legend+",
];

export function getLevelInfo(xp) {
  let level = 1;
  for (let i = 1; i < LEVEL_XP.length; i++) {
    if (xp >= LEVEL_XP[i]) level = i + 1;
    else break;
  }
  const from = LEVEL_XP[Math.min(level - 1, LEVEL_XP.length - 1)];
  const to = LEVEL_XP[Math.min(level, LEVEL_XP.length - 1)];
  const rank = RANKS[Math.min(level - 1, RANKS.length - 1)];
  const progress = to > from ? (xp - from) / (to - from) : 1;
  return {
    level,
    rank,
    progress: Math.min(progress, 1),
    xpToNext: Math.max(to - xp, 0),
  };
}

export function useGamification() {
  const [xp, setXp] = useState(0);
  const xpRef = useRef(0);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem("userXP");
        let cur = stored ? parseInt(stored) || 0 : 0;
        const last = await AsyncStorage.getItem("lastCheckin");
        if (last !== TODAY) {
          cur += 10;
          await AsyncStorage.multiSet([
            ["userXP", String(cur)],
            ["lastCheckin", TODAY],
          ]);
        }
        xpRef.current = cur;
        setXp(cur);
      } catch (_) {}
    })();
  }, []);

  const addXP = async (amount) => {
    const next = xpRef.current + amount;
    xpRef.current = next;
    setXp(next);
    AsyncStorage.setItem("userXP", String(next)).catch(() => {});
    return next;
  };

  return { xp, ...getLevelInfo(xp), addXP };
}
