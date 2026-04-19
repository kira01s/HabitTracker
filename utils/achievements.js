import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "earnedAchievements";

const LEVEL_XP = [0, 100, 250, 500, 800, 1200, 1700, 2300, 3000, 4000, 5500];
function getLevel(xp) {
  let level = 1;
  for (let i = 1; i < LEVEL_XP.length; i++) {
    if (xp >= LEVEL_XP[i]) level = i + 1;
    else break;
  }
  return level;
}

export const ACHIEVEMENTS = [
  {
    id: "first_habit",
    emoji: "🌱",
    name: "First Step",
    nameKey: "ach_first_habit",
    desc: "Complete your first habit",
    descKey: "ach_first_habit_desc",
    color: "#10B981",
    check: ({ habits }) =>
      habits.some(
        (h) =>
          h.lastCompletedDate ||
          (h.goalDays ?? 0) - (h.daysLeft ?? h.goalDays ?? 0) > 0,
      ),
  },
  {
    id: "streak_3",
    emoji: "✨",
    name: "Getting Started",
    nameKey: "ach_streak_3",
    desc: "3-day streak on any habit",
    descKey: "ach_streak_3_desc",
    color: "#F59E0B",
    check: ({ habits }) => habits.some((h) => (h.streak ?? 0) >= 3),
  },
  {
    id: "streak_7",
    emoji: "🔥",
    name: "On Fire",
    nameKey: "ach_streak_7",
    desc: "7-day streak on any habit",
    descKey: "ach_streak_7_desc",
    color: "#EF4444",
    check: ({ habits }) => habits.some((h) => (h.streak ?? 0) >= 7),
  },
  {
    id: "streak_30",
    emoji: "💎",
    name: "Diamond",
    nameKey: "ach_streak_30",
    desc: "30-day streak on any habit",
    descKey: "ach_streak_30_desc",
    color: "#3B82F6",
    check: ({ habits }) => habits.some((h) => (h.streak ?? 0) >= 30),
  },
  {
    id: "perfect_day",
    emoji: "⚡",
    name: "Perfect Day",
    nameKey: "ach_perfect_day",
    desc: "Complete ALL habits in one day",
    descKey: "ach_perfect_day_desc",
    color: "#F59E0B",
    check: ({ habits }) => {
      const today = new Date().toDateString();
      const eligible = habits.filter(h => !h.paused);
      return eligible.length > 0 && eligible.every((h) => h.lastCompletedDate === today);
    },
  },
  {
    id: "five_habits",
    emoji: "🎯",
    name: "Habit Collector",
    nameKey: "ach_five_habits",
    desc: "Add 5 or more habits",
    descKey: "ach_five_habits_desc",
    color: "#8B5CF6",
    check: ({ habits }) => habits.length >= 5,
  },
  {
    id: "ten_habits",
    emoji: "🗂️",
    name: "Full Agenda",
    nameKey: "ach_ten_habits",
    desc: "Add 10 or more habits",
    descKey: "ach_ten_habits_desc",
    color: "#6D28D9",
    check: ({ habits }) => habits.length >= 10,
  },
  {
    id: "xp_500",
    emoji: "🏆",
    name: "XP Hunter",
    nameKey: "ach_xp_500",
    desc: "Reach 500 XP",
    descKey: "ach_xp_500_desc",
    color: "#F59E0B",
    check: ({ xp }) => xp >= 500,
  },
  {
    id: "xp_1000",
    emoji: "👑",
    name: "XP Master",
    nameKey: "ach_xp_1000",
    desc: "Reach 1,000 XP",
    descKey: "ach_xp_1000_desc",
    color: "#FBBF24",
    check: ({ xp }) => xp >= 1000,
  },
  {
    id: "level_3",
    emoji: "🌟",
    name: "Rising Star",
    nameKey: "ach_level_3",
    desc: "Reach level 3",
    descKey: "ach_level_3_desc",
    color: "#A78BFA",
    check: ({ xp }) => getLevel(xp) >= 3,
  },
  {
    id: "level_5",
    emoji: "💫",
    name: "Champion",
    nameKey: "ach_level_5",
    desc: "Reach level 5",
    descKey: "ach_level_5_desc",
    color: "#7C3AED",
    check: ({ xp }) => getLevel(xp) >= 5,
  },
  {
    id: "streak_general_7",
    emoji: "📅",
    name: "Week Warrior",
    nameKey: "ach_week_warrior",
    desc: "7-day app streak",
    descKey: "ach_week_warrior_desc",
    color: "#06B6D4",
    check: ({ userStreak }) => userStreak >= 7,
  },
  {
    id: "streak_general_30",
    emoji: "💪",
    name: "Iron Will",
    nameKey: "ach_iron_will",
    desc: "30-day app streak",
    descKey: "ach_iron_will_desc",
    color: "#0284C7",
    check: ({ userStreak }) => userStreak >= 30,
  },
  {
    id: "total_50",
    emoji: "🎖️",
    name: "Dedicated",
    nameKey: "ach_dedicated",
    desc: "Complete 50 habit days total",
    descKey: "ach_dedicated_desc",
    color: "#D97706",
    check: ({ habits }) =>
      habits.reduce(
        (sum, h) => sum + ((h.goalDays ?? 0) - (h.daysLeft ?? h.goalDays ?? 0)),
        0,
      ) >= 50,
  },
  {
    id: "total_100",
    emoji: "🥇",
    name: "Century",
    nameKey: "ach_century",
    desc: "Complete 100 habit days total",
    descKey: "ach_century_desc",
    color: "#B45309",
    check: ({ habits }) =>
      habits.reduce(
        (sum, h) => sum + ((h.goalDays ?? 0) - (h.daysLeft ?? h.goalDays ?? 0)),
        0,
      ) >= 100,
  },
];

export async function loadEarnedAchievements() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (_) {
    return [];
  }
}

export async function checkAndSaveAchievements({ habits, xp, userStreak }) {
  const earned = await loadEarnedAchievements();
  const newlyEarned = [];

  // perfect_day is transient — re-check every time even if previously earned
  const TRANSIENT = new Set(["perfect_day"]);

  for (const achievement of ACHIEVEMENTS) {
    const alreadyEarned = earned.includes(achievement.id);
    if (!alreadyEarned || TRANSIENT.has(achievement.id)) {
      if (achievement.check({ habits, xp, userStreak })) {
        if (!alreadyEarned) {
          earned.push(achievement.id);
          newlyEarned.push(achievement);
        }
      }
    }
  }

  if (newlyEarned.length > 0) {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(earned));
  }

  return { earned, newlyEarned };
}
