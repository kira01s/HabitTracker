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
    desc: "Complete your first habit",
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
    desc: "3-day streak on any habit",
    color: "#F59E0B",
    check: ({ habits }) => habits.some((h) => (h.streak ?? 0) >= 3),
  },
  {
    id: "streak_7",
    emoji: "🔥",
    name: "On Fire",
    desc: "7-day streak on any habit",
    color: "#EF4444",
    check: ({ habits }) => habits.some((h) => (h.streak ?? 0) >= 7),
  },
  {
    id: "streak_30",
    emoji: "💎",
    name: "Diamond",
    desc: "30-day streak on any habit",
    color: "#3B82F6",
    check: ({ habits }) => habits.some((h) => (h.streak ?? 0) >= 30),
  },
  {
    id: "perfect_day",
    emoji: "⚡",
    name: "Perfect Day",
    desc: "Complete ALL habits in one day",
    color: "#F59E0B",
    check: ({ habits }) => {
      const today = new Date().toDateString();
      return (
        habits.length > 0 && habits.every((h) => h.lastCompletedDate === today)
      );
    },
  },
  {
    id: "five_habits",
    emoji: "🎯",
    name: "Habit Collector",
    desc: "Add 5 or more habits",
    color: "#8B5CF6",
    check: ({ habits }) => habits.length >= 5,
  },
  {
    id: "ten_habits",
    emoji: "🗂️",
    name: "Full Agenda",
    desc: "Add 10 or more habits",
    color: "#6D28D9",
    check: ({ habits }) => habits.length >= 10,
  },
  {
    id: "xp_500",
    emoji: "🏆",
    name: "XP Hunter",
    desc: "Reach 500 XP",
    color: "#F59E0B",
    check: ({ xp }) => xp >= 500,
  },
  {
    id: "xp_1000",
    emoji: "👑",
    name: "XP Master",
    desc: "Reach 1,000 XP",
    color: "#FBBF24",
    check: ({ xp }) => xp >= 1000,
  },
  {
    id: "level_3",
    emoji: "🌟",
    name: "Rising Star",
    desc: "Reach level 3",
    color: "#A78BFA",
    check: ({ xp }) => getLevel(xp) >= 3,
  },
  {
    id: "level_5",
    emoji: "💫",
    name: "Champion",
    desc: "Reach level 5",
    color: "#7C3AED",
    check: ({ xp }) => getLevel(xp) >= 5,
  },
  {
    id: "streak_general_7",
    emoji: "📅",
    name: "Week Warrior",
    desc: "7-day app streak",
    color: "#06B6D4",
    check: ({ userStreak }) => userStreak >= 7,
  },
  {
    id: "streak_general_30",
    emoji: "💪",
    name: "Iron Will",
    desc: "30-day app streak",
    color: "#0284C7",
    check: ({ userStreak }) => userStreak >= 30,
  },
  {
    id: "total_50",
    emoji: "🎖️",
    name: "Dedicated",
    desc: "Complete 50 habit days total",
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
    desc: "Complete 100 habit days total",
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

  for (const achievement of ACHIEVEMENTS) {
    if (!earned.includes(achievement.id)) {
      if (achievement.check({ habits, xp, userStreak })) {
        earned.push(achievement.id);
        newlyEarned.push(achievement);
      }
    }
  }

  if (newlyEarned.length > 0) {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(earned));
  }

  return { earned, newlyEarned };
}
