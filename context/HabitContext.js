import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "./authcontext";
import { pushToCloud, syncHabitLogs } from "../services/firestoreSync";
import { updateHabitWidget } from "../widgets/widgetUpdater";

const STORAGE_KEY = "selectedHabits";

const matchHabit = (habit, index, id) =>
  habit?.id !== undefined
    ? habit.id === id
    : typeof id === "string"
    ? habit.name === id
    : index === id;

export const HabitContext = createContext(undefined);

export const useHabits = () => {
  const ctx = useContext(HabitContext);
  if (!ctx) {
    throw new Error("useHabits must be used inside HabitProvider");
  }
  return ctx;
};

export const HabitProvider = ({ children }) => {
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user, registerResetCallback } = useAuth();
  const uid = user?.uid;

  const loadHabits = useCallback(async () => {
    setLoading(true);
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      setHabits(stored ? (JSON.parse(stored) || []) : []);
    } catch (e) {
      console.log("Failed loading habits:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  const saveHabits = async (nextHabits) => {
    setHabits(nextHabits);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextHabits));
    } catch (e) {
      console.log("Failed saving habits:", e);
    }
    // Fire-and-forget cloud sync + widget update
    pushToCloud(uid, "selectedHabits", JSON.stringify(nextHabits)).catch(() => {});
    updateHabitWidget().catch(() => {});
  };

  useEffect(() => {
    loadHabits();
    // On user switch: authcontext already pulled cloud data → just re-read AsyncStorage
    registerResetCallback(loadHabits);
    return () => { registerResetCallback(null); };
  }, [loadHabits, registerResetCallback]);

  const addHabit = async (habit) => {
    const nextHabits = [...habits, habit];
    await saveHabits(nextHabits);
  };

  const updateCalendarLog = async (nextHabits, date) => {
    try {
      const done  = nextHabits.filter(h => h.lastCompletedDate === date).length;
      const total = nextHabits.length;
      if (total === 0) return;
      const stored = await AsyncStorage.getItem("calendarLog");
      const log = stored ? JSON.parse(stored) : {};
      log[date] = { done, total };
      const serialized = JSON.stringify(log);
      await AsyncStorage.setItem("calendarLog", serialized);
      pushToCloud(uid, "calendarLog", serialized).catch(() => {});
    } catch (_) {}
  };

  const logHabitCompletion = async (habitKey, date) => {
    try {
      const logKey = `habit_log_${habitKey}`;
      const raw = await AsyncStorage.getItem(logKey);
      const log = raw ? JSON.parse(raw) : [];
      if (!log.includes(date)) {
        await AsyncStorage.setItem(logKey, JSON.stringify([...log, date].slice(-365)));
        syncHabitLogs(uid).catch(() => {});
      }
    } catch (_) {}
  };

  const completeHabit = async (id) => {
    const today = new Date().toDateString();
    const habitToLog = habits.find((h, index) => matchHabit(h, index, id));
    const nextHabits = habits.map((h, index) => {
      if (!matchHabit(h, index, id)) return h;
      if (h.lastCompletedDate === today) return h;
      return {
        ...h,
        streak: (h.streak ?? 0) + 1,
        daysLeft: Math.max((h.daysLeft ?? 1) - 1, 0),
        lastCompletedDate: today,
      };
    });
    await saveHabits(nextHabits);
    await updateCalendarLog(nextHabits, today);
    if (habitToLog && habitToLog.lastCompletedDate !== today) {
      await logHabitCompletion(habitToLog.id ?? habitToLog.name, today);
    }
  };

  const importHabits = async (newHabits) => {
    await saveHabits(newHabits);
  };

  const updateHabit = async (id, changes) => {
    const nextHabits = habits.map((h, index) => {
      if (!matchHabit(h, index, id)) return h;
      return { ...h, ...changes };
    });
    await saveHabits(nextHabits);
  };

  const addCigarette = async (id) => {
    const today = new Date().toDateString();
    const nextHabits = habits.map((h, index) => {
      if (!matchHabit(h, index, id)) return h;
      const currentCount =
        h.cigarettesDate === today ? h.cigarettesToday || 0 : 0;
      return {
        ...h,
        cigarettesToday: currentCount + 1,
        cigarettesDate: today,
      };
    });
    await saveHabits(nextHabits);

    // Sincronizează smokingData pentru SmokingTracker din habitDetails
    const updatedHabit = nextHabits.find((h, index) => matchHabit(h, index, id));
    if (updatedHabit) {
      const existingRaw = await AsyncStorage.getItem("smokingData");
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      existing[today] = updatedHabit.cigarettesToday;
      await AsyncStorage.setItem("smokingData", JSON.stringify(existing));
    }
  };

  const removeCigarette = async (id) => {
    const today = new Date().toDateString();
    const nextHabits = habits.map((h, index) => {
      if (!matchHabit(h, index, id)) return h;
      const currentCount = h.cigarettesDate === today ? h.cigarettesToday || 0 : 0;
      const newCount = Math.max(currentCount - 1, 0);
      return { ...h, cigarettesToday: newCount, cigarettesDate: today };
    });
    await saveHabits(nextHabits);
    const updatedHabit = nextHabits.find((h, index) => matchHabit(h, index, id));
    if (updatedHabit) {
      const existingRaw = await AsyncStorage.getItem("smokingData");
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      existing[today] = updatedHabit.cigarettesToday;
      await AsyncStorage.setItem("smokingData", JSON.stringify(existing));
    }
  };

  const addWaterCup = async (id, amount = 250) => {
    const today = new Date().toDateString();
    let completedWaterKey = null;
    const nextHabits = habits.map((h, index) => {
      if (!matchHabit(h, index, id)) return h;
      const currentMl = h.waterDate === today ? h.waterTodayMl || 0 : 0;
      const newMl = currentMl + amount;
      const goal = parseInt(h.params?.dailyGoal || 2000);
      const shouldComplete = newMl >= goal && h.lastCompletedDate !== today;
      if (shouldComplete) completedWaterKey = h.id ?? h.name;
      return {
        ...h,
        waterTodayMl: newMl,
        waterDate: today,
        ...(shouldComplete
          ? {
              streak: (h.streak ?? 0) + 1,
              daysLeft: Math.max((h.daysLeft ?? 1) - 1, 0),
              lastCompletedDate: today,
            }
          : {}),
      };
    });
    await saveHabits(nextHabits);
    await updateCalendarLog(nextHabits, today);

    if (completedWaterKey) await logHabitCompletion(completedWaterKey, today);

    // Sincronizează și waterData pentru WaterTracker din habitDetails
    const updatedHabit = nextHabits.find((h, index) => matchHabit(h, index, id));
    if (updatedHabit) {
      const existingRaw = await AsyncStorage.getItem("waterData");
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      const currentGoal = existing.goal || parseInt(updatedHabit.params?.dailyGoal || 2000);
      await AsyncStorage.setItem(
        "waterData",
        JSON.stringify({ goal: currentGoal, drank: updatedHabit.waterTodayMl, date: today }),
      );
    }
  };

  const removeHabit = async (id) => {
    const nextHabits = habits.filter((h, index) => !matchHabit(h, index, id));
    await saveHabits(nextHabits);
  };

  const addHabitCount = async (id) => {
    const today = new Date().toDateString();
    let completedKey = null;
    const nextHabits = habits.map((h, index) => {
      if (!matchHabit(h, index, id)) return h;
      const currentCount = h.countDate === today ? h.countToday || 0 : 0;
      const newCount     = currentCount + 1;
      const goal         = parseInt(h.params?.countGoal || 0);
      const shouldComplete = goal > 0 && newCount >= goal && h.lastCompletedDate !== today;
      if (shouldComplete) completedKey = h.id ?? h.name;
      return {
        ...h,
        countToday: newCount,
        countDate: today,
        ...(shouldComplete ? {
          streak: (h.streak ?? 0) + 1,
          daysLeft: Math.max((h.daysLeft ?? 1) - 1, 0),
          lastCompletedDate: today,
        } : {}),
      };
    });
    await saveHabits(nextHabits);
    await updateCalendarLog(nextHabits, today);
    if (completedKey) await logHabitCompletion(completedKey, today);
  };

  const removeHabitCount = async (id) => {
    const today = new Date().toDateString();
    const nextHabits = habits.map((h, index) => {
      if (!matchHabit(h, index, id)) return h;
      const currentCount = h.countDate === today ? h.countToday || 0 : 0;
      if (currentCount === 0) return h;
      return { ...h, countToday: currentCount - 1, countDate: today };
    });
    await saveHabits(nextHabits);
  };

  const uncompleteHabit = async (id) => {
    const today = new Date().toDateString();
    const nextHabits = habits.map((h, index) => {
      if (!matchHabit(h, index, id)) return h;
      if (h.lastCompletedDate !== today) return h;
      return {
        ...h,
        streak: Math.max((h.streak ?? 1) - 1, 0),
        daysLeft: (h.daysLeft ?? 0) + 1,
        lastCompletedDate: null,
      };
    });
    await saveHabits(nextHabits);
    await updateCalendarLog(nextHabits, today);
  };


  return (
    <HabitContext.Provider
      value={{
        habits,
        loading,
        addHabit,
        completeHabit,
        uncompleteHabit,
        importHabits,
        updateHabit,
        addCigarette,
        removeCigarette,
        addWaterCup,
        addHabitCount,
        removeHabitCount,
        removeHabit,
      }}
    >
      {children}
    </HabitContext.Provider>
  );
};
