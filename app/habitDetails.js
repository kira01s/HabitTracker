import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";

import { useHabits } from "../context/HabitContext";
import { habits as ALL_HABITS } from "../data/habits";
import { useLanguage } from "../context/LanguageContext";

const TODAY = new Date().toDateString();
const CUP_ML = 250;

// ─────────────────────────────────────────────────────────────
// Pulse animation hook
// ─────────────────────────────────────────────────────────────
function usePulse() {
  const scale = useRef(new Animated.Value(1)).current;
  const pulse = () => {
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.88,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 130,
        useNativeDriver: true,
      }),
    ]).start();
  };
  return { scale, pulse };
}

// ─────────────────────────────────────────────────────────────
// Water Cup component
// ─────────────────────────────────────────────────────────────
function WaterCup({ filled, onPress, index }) {
  const scale = useRef(new Animated.Value(1)).current;
  const fill = useRef(new Animated.Value(filled ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(fill, {
      toValue: filled ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [filled]);

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.85,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();
    onPress(index);
  };

  const fillHeight = fill.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.8}
        style={cupStyle.wrapper}
      >
        <View style={cupStyle.outer}>
          <Animated.View style={[cupStyle.fill, { height: fillHeight }]} />
          <Text style={cupStyle.emoji}>{filled ? "💧" : "🥛"}</Text>
        </View>
        <Text style={cupStyle.label}>{CUP_ML}ml</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const cupStyle = StyleSheet.create({
  wrapper: { alignItems: "center", margin: 5 },
  outer: {
    width: 52,
    height: 60,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    borderWidth: 2,
    borderColor: "#BFDBFE",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  fill: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#60A5FA",
    opacity: 0.5,
  },
  emoji: { fontSize: 20 },
  label: { fontSize: 9, color: "#93C5FD", marginTop: 3, fontWeight: "600" },
});

// ─────────────────────────────────────────────────────────────
// Embedded Water Tracker
// ─────────────────────────────────────────────────────────────
function WaterTracker({ habit }) {
  const { addWaterCup } = useHabits();
  const { t } = useLanguage();
  const [goal, setGoal] = useState(2000);
  const [drank, setDrank] = useState(0);
  const [weight, setWeight] = useState("");
  const [showCalc, setShowCalc] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const savedGoal = await AsyncStorage.getItem("waterGoal");
      if (savedGoal) setGoal(Number(savedGoal));
      const stored = await AsyncStorage.getItem("waterData");
      if (stored) {
        const data = JSON.parse(stored);
        if (data.date === TODAY) {
          setDrank(data.drank || 0);
          if (data.goal) setGoal(data.goal);
        } else setDrank(0);
      }
    } catch (e) {}
  };

  const saveWater = async (newDrank, newGoal) => {
    const g = newGoal ?? goal;
    try {
      await AsyncStorage.setItem(
        "waterData",
        JSON.stringify({ goal: g, drank: newDrank, date: TODAY }),
      );
    } catch (e) {}
  };

  const handleCupPress = async (cupIndex) => {
    const currentFilled = Math.floor(drank / CUP_ML);
    let newDrank =
      cupIndex < currentFilled ? cupIndex * CUP_ML : (cupIndex + 1) * CUP_ML;
    setDrank(newDrank);
    await saveWater(newDrank);
    const diff = newDrank - drank;
    if (diff > 0) await addWaterCup(habit.id ?? habit.name, diff);
  };

  const handleQuickAdd = async (ml) => {
    const newDrank = drank + ml;
    setDrank(newDrank);
    await saveWater(newDrank);
    await addWaterCup(habit.id ?? habit.name, ml);
  };

  const calculateGoal = async () => {
    const kg = parseFloat(weight);
    if (!kg) return;
    const newGoal = Math.round(kg * 35);
    setGoal(newGoal);
    setDrank(0);
    await AsyncStorage.setItem("waterGoal", newGoal.toString());
    await saveWater(0, newGoal);
    setShowCalc(false);
    setWeight("");
  };

  const goalCups = Math.ceil(goal / CUP_ML);
  const drankCups = Math.floor(drank / CUP_ML);
  const totalCups = Math.max(goalCups, drankCups);
  const percent = Math.round((drank / goal) * 100);
  const overGoal = drank > goal;

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("hydration_today")}</Text>
      <View style={styles.waterProgressRow}>
        <Text style={styles.waterDrank}>
          {drank} ml
          {overGoal && <Text style={styles.overGoalText}>{t("over_goal")}</Text>}
        </Text>
        <Text style={styles.waterGoalText}>goal: {goal} ml</Text>
      </View>
      <View style={styles.barBgBlue}>
        <View
          style={[styles.barFillBlue, { width: `${Math.min(percent, 100)}%` }]}
        />
      </View>
      <Text style={styles.percentText}>{percent}%</Text>
      <View style={styles.cupsGrid}>
        {Array.from({ length: totalCups }).map((_, i) => (
          <WaterCup
            key={i}
            index={i}
            filled={i < drankCups}
            onPress={handleCupPress}
          />
        ))}
      </View>
      <Text style={styles.cupsHint}>{t("tap_cup")}</Text>
      <View style={styles.quickRow}>
        {[200, 330, 500, 750].map((ml) => (
          <TouchableOpacity
            key={ml}
            style={styles.quickBtn}
            onPress={() => handleQuickAdd(ml)}
          >
            <Text style={styles.quickBtnText}>+{ml}ml</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity
        style={styles.calcToggle}
        onPress={() => setShowCalc(!showCalc)}
      >
        <Ionicons name="calculator-outline" size={16} color="#2563EB" />
        <Text style={styles.calcToggleText}>
          {showCalc ? t("hide_calculator") : t("calculate_goal")}
        </Text>
        <Ionicons
          name={showCalc ? "chevron-up" : "chevron-down"}
          size={14}
          color="#2563EB"
        />
      </TouchableOpacity>
      {showCalc && (
        <View style={styles.calcBox}>
          <Text style={styles.calcLabel}>{t("your_weight_kg")}</Text>
          <View style={styles.calcRow}>
            <TextInput
              style={styles.calcInput}
              keyboardType="numeric"
              placeholder="e.g. 65"
              placeholderTextColor="#bbb"
              value={weight}
              onChangeText={setWeight}
            />
            <TouchableOpacity style={styles.calcBtn} onPress={calculateGoal}>
              <Text style={styles.calcBtnText}>{t("calculate")}</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.calcHint}>{t("formula_water")}</Text>
        </View>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Embedded Quit Smoking Tracker
// ─────────────────────────────────────────────────────────────
function SmokingTracker({ habit }) {
  const { addCigarette } = useHabits();
  const { t } = useLanguage();
  const [todayCount, setTodayCount] = useState(0);
  const [history, setHistory] = useState({});
  const { scale, pulse } = usePulse();

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem("smokingData");
      if (!stored) return;
      const data = JSON.parse(stored);
      setHistory(data);
      setTodayCount(data[TODAY] ?? 0);
    } catch (e) {}
  };

  const saveData = async (newHistory) => {
    try {
      await AsyncStorage.setItem("smokingData", JSON.stringify(newHistory));
    } catch (e) {}
  };

  const handleAdd = async () => {
    pulse();
    const newCount = todayCount + 1;
    setTodayCount(newCount);
    const newHistory = { ...history, [TODAY]: newCount };
    setHistory(newHistory);
    await saveData(newHistory);
    await addCigarette(habit.id ?? habit.name);
  };

  const handleUndo = async () => {
    if (todayCount === 0) return;
    const newCount = todayCount - 1;
    setTodayCount(newCount);
    const newHistory = { ...history, [TODAY]: newCount };
    setHistory(newHistory);
    await saveData(newHistory);
  };

  const targetPerDay = parseInt(habit?.params?.cigarettesPerDay || 0);
  const smokeFree = todayCount === 0;
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toDateString();
    return {
      key,
      label: d.toLocaleDateString("en", { weekday: "short" }),
      count: history[key] ?? null,
      isToday: key === TODAY,
    };
  });
  const maxCount = Math.max(...weekDays.map((d) => d.count || 0), 1);

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("cigarettes_today")}</Text>
      <View
        style={[
          styles.smokingStatus,
          { borderColor: smokeFree ? "#10B981" : "#EF4444" },
        ]}
      >
        <Text
          style={[
            styles.smokingStatusText,
            { color: smokeFree ? "#10B981" : "#EF4444" },
          ]}
        >
          {smokeFree
            ? t("smoke_free")
            : `${todayCount} ${todayCount !== 1 ? t("cigarettes_smoked") : t("cigarette") + " smoked"}`}
        </Text>
      </View>
      <View style={styles.smokingRow}>
        <Animated.View style={{ transform: [{ scale }] }}>
          <TouchableOpacity
            style={styles.smokingAddBtn}
            onPress={handleAdd}
            activeOpacity={0.8}
          >
            <Text style={styles.smokingAddIcon}>🚬</Text>
            <Text style={styles.smokingAddText}>{t("add_btn")}</Text>
          </TouchableOpacity>
        </Animated.View>
        <Text style={styles.smokingCount}>{todayCount}</Text>
        <TouchableOpacity
          style={[styles.smokingUndoBtn, todayCount === 0 && { opacity: 0.3 }]}
          onPress={handleUndo}
          disabled={todayCount === 0}
        >
          <Ionicons name="arrow-undo" size={18} color="#6B7280" />
          <Text style={styles.smokingUndoText}>{t("undo")}</Text>
        </TouchableOpacity>
      </View>
      {targetPerDay > 0 && (
        <Text style={styles.targetText}>
          {t("target_max").replace("{{n}}", targetPerDay)} ·{" "}
          <Text
            style={{
              color: todayCount <= targetPerDay ? "#10B981" : "#EF4444",
              fontWeight: "700",
            }}
          >
            {todayCount <= targetPerDay ? t("on_track") : t("over_target")}
          </Text>
        </Text>
      )}
      <Text style={styles.weekLabel}>{t("week_label")}</Text>
      <View style={styles.weekRow}>
        {weekDays.map((day, i) => {
          const barH = day.count ? Math.max((day.count / maxCount) * 50, 6) : 4;
          return (
            <View key={i} style={styles.weekCol}>
              {day.count !== null && (
                <Text style={styles.weekCount}>{day.count}</Text>
              )}
              <View style={styles.weekBarTrack}>
                <View
                  style={[
                    styles.weekBar,
                    {
                      height: barH,
                      backgroundColor: day.isToday
                        ? "#EF4444"
                        : day.count === 0
                          ? "#34D399"
                          : "#FCA5A5",
                    },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.weekDay,
                  day.isToday && { color: "#EF4444", fontWeight: "700" },
                ]}
              >
                {day.label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Fasting Tracker — start/stop timer
// ─────────────────────────────────────────────────────────────
function FastingTracker({ habit }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [startTime, setStartTime] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [history, setHistory] = useState([]);
  const intervalRef = useRef(null);
  const targetHours = parseFloat(habit?.params?.fastingHours || 16);
  const targetMs = targetHours * 3600 * 1000;

  useFocusEffect(
    useCallback(() => {
      loadData();
      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }, []),
  );

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setElapsed(Date.now() - startTime);
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, startTime]);

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(`fasting_${habit.name}`);
      if (!stored) return;
      const data = JSON.parse(stored);
      if (data.startTime && data.isRunning) {
        setStartTime(data.startTime);
        setElapsed(Date.now() - data.startTime);
        setIsRunning(true);
      }
      if (data.history) setHistory(data.history);
    } catch (e) {}
  };

  const saveData = async (update) => {
    try {
      const stored = await AsyncStorage.getItem(`fasting_${habit.name}`);
      const existing = stored ? JSON.parse(stored) : {};
      await AsyncStorage.setItem(
        `fasting_${habit.name}`,
        JSON.stringify({ ...existing, ...update }),
      );
    } catch (e) {}
  };

  const handleStart = async () => {
    const now = Date.now();
    setStartTime(now);
    setElapsed(0);
    setIsRunning(true);
    await saveData({ startTime: now, isRunning: true });
  };

  const handleStop = async () => {
    setIsRunning(false);
    const durationMs = elapsed;
    const durationH = (durationMs / 3600000).toFixed(1);
    const entry = { date: TODAY, durationH: parseFloat(durationH), startTime };
    const newHistory = [entry, ...history].slice(0, 7);
    setHistory(newHistory);
    setElapsed(0);
    setStartTime(null);
    await saveData({ startTime: null, isRunning: false, history: newHistory });
    if (durationMs >= targetMs && habit.lastCompletedDate !== TODAY) {
      await completeHabit(habit.id ?? habit.name);
    }
  };

  const formatTime = (ms) => {
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const progress = Math.min(elapsed / targetMs, 1);
  const percent = Math.round(progress * 100);
  const isGoalReached = elapsed >= targetMs;

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("fasting_timer")}</Text>
      <View style={styles.fastingGoalRow}>
        <Ionicons name="time-outline" size={16} color="#7C3AED" />
        <Text style={styles.fastingGoalText}>
          {t("fasting_goal").replace("{{h}}", targetHours)}
        </Text>
      </View>

      {/* Timer display */}
      <View
        style={[
          styles.fastingTimerBox,
          isRunning && styles.fastingTimerBoxActive,
        ]}
      >
        <Text
          style={[styles.fastingTimer, isRunning && styles.fastingTimerActive]}
        >
          {formatTime(elapsed)}
        </Text>
        {isGoalReached && (
          <Text style={styles.fastingGoalReached}>{t("goal_reached")}</Text>
        )}
      </View>

      {/* Progress bar */}
      <View style={styles.fastingBarBg}>
        <View
          style={[
            styles.fastingBarFill,
            {
              width: `${percent}%`,
              backgroundColor: isGoalReached ? "#10B981" : "#7C3AED",
            },
          ]}
        />
      </View>
      <Text style={styles.fastingPercent}>
        {percent}% {t("of_hours").replace("{{h}}", targetHours)}
      </Text>

      {/* Start / Stop button */}
      <TouchableOpacity
        style={[styles.fastingBtn, isRunning && styles.fastingBtnStop]}
        onPress={isRunning ? handleStop : handleStart}
        activeOpacity={0.85}
      >
        <Ionicons
          name={isRunning ? "stop-circle" : "play-circle"}
          size={24}
          color="white"
        />
        <Text style={styles.fastingBtnText}>
          {isRunning ? t("stop_fast") : t("start_fast")}
        </Text>
      </TouchableOpacity>

      {/* History */}
      {history.length > 0 && (
        <View style={styles.fastingHistory}>
          <Text style={styles.fastingHistoryTitle}>{t("recent_fasts")}</Text>
          {history.slice(0, 5).map((entry, i) => (
            <View key={i} style={styles.fastingHistoryRow}>
              <Text style={styles.fastingHistoryDate}>{entry.date}</Text>
              <Text
                style={[
                  styles.fastingHistoryDur,
                  {
                    color:
                      entry.durationH >= targetHours ? "#10B981" : "#F59E0B",
                  },
                ]}
              >
                {entry.durationH}h {entry.durationH >= targetHours ? "✓" : ""}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Tasks Tracker — plan the day with priority + deadline
// ─────────────────────────────────────────────────────────────
function TasksTracker({ habit }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState("");
  const [priority, setPriority] = useState("medium");
  const [deadline, setDeadline] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(`tasks_${habit.name}`);
      if (!stored) return;
      const data = JSON.parse(stored);
      // Keep today's tasks + future deadlines
      setTasks(data.tasks || []);
    } catch (e) {}
  };

  const saveData = async (newTasks) => {
    try {
      await AsyncStorage.setItem(
        `tasks_${habit.name}`,
        JSON.stringify({ tasks: newTasks }),
      );
    } catch (e) {}
  };

  const addTask = async () => {
    if (!newTask.trim()) return;
    const task = {
      id: Date.now().toString(),
      text: newTask.trim(),
      priority,
      deadline: deadline.trim(),
      done: false,
      createdAt: TODAY,
    };
    const newTasks = [task, ...tasks];
    setTasks(newTasks);
    await saveData(newTasks);
    setNewTask("");
    setDeadline("");
    setPriority("medium");
    setShowAdd(false);
  };

  const toggleTask = async (id) => {
    const newTasks = tasks.map((t) =>
      t.id === id ? { ...t, done: !t.done } : t,
    );
    setTasks(newTasks);
    await saveData(newTasks);
    const allDone = newTasks
      .filter((t) => t.createdAt === TODAY)
      .every((t) => t.done);
    if (
      allDone &&
      newTasks.filter((t) => t.createdAt === TODAY).length > 0 &&
      habit.lastCompletedDate !== TODAY
    ) {
      await completeHabit(habit.id ?? habit.name);
    }
  };

  const deleteTask = async (id) => {
    const newTasks = tasks.filter((t) => t.id !== id);
    setTasks(newTasks);
    await saveData(newTasks);
  };

  const PRIORITY_COLORS = {
    high: "#EF4444",
    medium: "#F59E0B",
    low: "#10B981",
  };
  const PRIORITY_LABELS = { high: t("priority_high"), medium: t("priority_medium"), low: t("priority_low") };

  const todayTasks = tasks.filter((t) => t.createdAt === TODAY);
  const doneTodayCount = todayTasks.filter((t) => t.done).length;

  return (
    <View style={styles.trackerCard}>
      <View style={styles.tasksHeader}>
        <Text style={styles.trackerTitle}>{t("todays_tasks")}</Text>
        <Text style={styles.tasksProgress}>
          {doneTodayCount}/{todayTasks.length} {t("tasks_done")}
        </Text>
      </View>

      {/* Add task button */}
      <TouchableOpacity
        style={styles.addTaskBtn}
        onPress={() => setShowAdd(!showAdd)}
      >
        <Ionicons
          name={showAdd ? "chevron-up" : "add-circle-outline"}
          size={20}
          color="#7C3AED"
        />
        <Text style={styles.addTaskBtnText}>
          {showAdd ? t("cancel_btn") : t("add_task")}
        </Text>
      </TouchableOpacity>

      {showAdd && (
        <View style={styles.addTaskForm}>
          <TextInput
            style={styles.taskInput}
            placeholder={t("task_placeholder")}
            placeholderTextColor="#bbb"
            value={newTask}
            onChangeText={setNewTask}
          />
          {/* Priority selector */}
          <View style={styles.priorityRow}>
            {["high", "medium", "low"].map((p) => (
              <TouchableOpacity
                key={p}
                style={[
                  styles.priorityChip,
                  {
                    borderColor: PRIORITY_COLORS[p],
                    backgroundColor:
                      priority === p ? PRIORITY_COLORS[p] : "white",
                  },
                ]}
                onPress={() => setPriority(p)}
              >
                <Text
                  style={[
                    styles.priorityChipText,
                    { color: priority === p ? "white" : PRIORITY_COLORS[p] },
                  ]}
                >
                  {PRIORITY_LABELS[p]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {/* Deadline */}
          <TextInput
            style={styles.deadlineInput}
            placeholder={t("deadline_placeholder")}
            placeholderTextColor="#bbb"
            value={deadline}
            onChangeText={setDeadline}
          />
          <TouchableOpacity style={styles.saveTaskBtn} onPress={addTask}>
            <Text style={styles.saveTaskBtnText}>{t("add_task")}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Task list */}
      {tasks.length === 0 ? (
        <Text style={styles.tasksEmpty}>
          {t("no_tasks")}
        </Text>
      ) : (
        tasks.map((task) => (
          <View
            key={task.id}
            style={[styles.taskRow, task.done && styles.taskRowDone]}
          >
            <TouchableOpacity
              style={[styles.taskCheck, task.done && styles.taskCheckDone]}
              onPress={() => toggleTask(task.id)}
            >
              {task.done && (
                <Ionicons name="checkmark" size={14} color="white" />
              )}
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={[styles.taskText, task.done && styles.taskTextDone]}>
                {task.text}
              </Text>
              <View style={styles.taskMeta}>
                <View
                  style={[
                    styles.priorityDot,
                    { backgroundColor: PRIORITY_COLORS[task.priority] },
                  ]}
                />
                <Text style={styles.taskMetaText}>
                  {PRIORITY_LABELS[task.priority]}
                </Text>
                {task.deadline ? (
                  <Text style={styles.taskDeadline}>· {task.deadline}</Text>
                ) : null}
              </View>
            </View>
            <TouchableOpacity
              onPress={() => deleteTask(task.id)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="trash-outline" size={16} color="#D1D5DB" />
            </TouchableOpacity>
          </View>
        ))
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Language Tracker — multiple languages
// ─────────────────────────────────────────────────────────────
function LanguageTracker({ habit }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [languages, setLanguages] = useState([]);
  const [newLang, setNewLang] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const targetMinutes = parseInt(habit?.params?.minutes || 20);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(`languages_${habit.name}`);
      if (!stored) return;
      setLanguages(JSON.parse(stored));
    } catch (e) {}
  };

  const saveData = async (langs) => {
    try {
      await AsyncStorage.setItem(
        `languages_${habit.name}`,
        JSON.stringify(langs),
      );
    } catch (e) {}
  };

  const addLanguage = async () => {
    if (!newLang.trim()) return;
    const lang = {
      id: Date.now().toString(),
      name: newLang.trim(),
      emoji: "🌍",
      todayMinutes: 0,
      todayDate: "",
      streak: 0,
      lastStudied: "",
    };
    const newLangs = [...languages, lang];
    setLanguages(newLangs);
    await saveData(newLangs);
    setNewLang("");
    setShowAdd(false);
  };

  const addMinutes = async (id, amount) => {
    const newLangs = languages.map((l) => {
      if (l.id !== id) return l;
      const todayMins =
        l.todayDate === TODAY ? (l.todayMinutes || 0) + amount : amount;
      const streak =
        l.lastStudied === new Date(Date.now() - 86400000).toDateString() ||
        l.lastStudied === TODAY
          ? l.streak
          : 0;
      const newStreak = l.todayDate !== TODAY ? streak + 1 : l.streak;
      return {
        ...l,
        todayMinutes: todayMins,
        todayDate: TODAY,
        streak: newStreak,
        lastStudied: TODAY,
      };
    });
    setLanguages(newLangs);
    await saveData(newLangs);
    const totalToday = newLangs.reduce(
      (sum, l) => sum + (l.todayDate === TODAY ? l.todayMinutes : 0),
      0,
    );
    if (totalToday >= targetMinutes && habit.lastCompletedDate !== TODAY) {
      await completeHabit(habit.id ?? habit.name);
    }
  };

  const removeLanguage = async (id) => {
    Alert.alert(t("remove_language_title"), t("remove_language_confirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("remove"),
        style: "destructive",
        onPress: async () => {
          const newLangs = languages.filter((l) => l.id !== id);
          setLanguages(newLangs);
          await saveData(newLangs);
        },
      },
    ]);
  };

  const LANG_EMOJIS = {
    spanish: "🇪🇸",
    french: "🇫🇷",
    german: "🇩🇪",
    italian: "🇮🇹",
    portuguese: "🇵🇹",
    japanese: "🇯🇵",
    chinese: "🇨🇳",
    korean: "🇰🇷",
    arabic: "🇸🇦",
    russian: "🇷🇺",
    romanian: "🇷🇴",
    english: "🇬🇧",
  };

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("languages_title")}</Text>
      <Text style={styles.langGoal}>{t("lang_goal").replace("{{n}}", targetMinutes)}</Text>

      {languages.map((lang) => {
        const todayMins = lang.todayDate === TODAY ? lang.todayMinutes : 0;
        const progress = Math.min(todayMins / targetMinutes, 1);
        const emoji = LANG_EMOJIS[lang.name.toLowerCase()] || "🌍";
        return (
          <View key={lang.id} style={styles.langCard}>
            <View style={styles.langHeader}>
              <Text style={styles.langEmoji}>{emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.langName}>{lang.name}</Text>
                <Text style={styles.langStreak}>
                  🔥 {lang.streak} {t("day_streak")}
                </Text>
              </View>
              <Text style={styles.langMinutes}>{todayMins} {t("min_today")}</Text>
              <TouchableOpacity
                onPress={() => removeLanguage(lang.id)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name="close-circle-outline"
                  size={18}
                  color="#D1D5DB"
                />
              </TouchableOpacity>
            </View>
            <View style={styles.langBar}>
              <View
                style={[styles.langBarFill, { width: `${progress * 100}%` }]}
              />
            </View>
            <View style={styles.langBtns}>
              {[10, 15, 20, 30].map((m) => (
                <TouchableOpacity
                  key={m}
                  style={styles.langBtn}
                  onPress={() => addMinutes(lang.id, m)}
                >
                  <Text style={styles.langBtnText}>+{m}m</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );
      })}

      <TouchableOpacity
        style={styles.addLangBtn}
        onPress={() => setShowAdd(!showAdd)}
      >
        <Ionicons
          name={showAdd ? "chevron-up" : "add-circle-outline"}
          size={18}
          color="#7C3AED"
        />
        <Text style={styles.addLangBtnText}>
          {showAdd ? t("cancel_btn") : t("add_language")}
        </Text>
      </TouchableOpacity>

      {showAdd && (
        <View style={styles.addLangForm}>
          <TextInput
            style={styles.langInput}
            placeholder={t("lang_placeholder")}
            placeholderTextColor="#bbb"
            value={newLang}
            onChangeText={setNewLang}
          />
          <TouchableOpacity style={styles.addLangSave} onPress={addLanguage}>
            <Text style={styles.addLangSaveText}>{t("add")}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Sleep Tracker (embedded) — reads from sleepData
// ─────────────────────────────────────────────────────────────
function SleepTrackerEmbed({ habit }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [entries, setEntries] = useState({});
  const [bedHour, setBedHour] = useState(23);
  const [bedMin, setBedMin] = useState(0);
  const [wakeHour, setWakeHour] = useState(7);
  const [wakeMin, setWakeMin] = useState(0);
  const [quality, setQuality] = useState(null);
  const [savedToday, setSavedToday] = useState(false);
  const targetHours = parseFloat(habit?.params?.targetHours || 0);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem("sleepData");
      if (!stored) return;
      const data = JSON.parse(stored);
      setEntries(data);
      const todayEntry = data[new Date().toISOString().split("T")[0]];
      if (todayEntry) {
        setBedHour(todayEntry.bedHour ?? 23);
        setBedMin(todayEntry.bedMin ?? 0);
        setWakeHour(todayEntry.wakeHour ?? 7);
        setWakeMin(todayEntry.wakeMin ?? 0);
        setQuality(todayEntry.quality ?? null);
        setSavedToday(true);
      }
    } catch (e) {}
  };

  const calcHours = () => {
    let diff = wakeHour * 60 + wakeMin - (bedHour * 60 + bedMin);
    if (diff < 0) diff += 24 * 60;
    return parseFloat((diff / 60).toFixed(1));
  };

  const saveToday = async () => {
    if (!quality) return;
    const hours = calcHours();
    const todayKey = new Date().toISOString().split("T")[0];
    const newEntries = {
      ...entries,
      [todayKey]: { hours, quality, bedHour, bedMin, wakeHour, wakeMin },
    };
    setEntries(newEntries);
    setSavedToday(true);
    try {
      await AsyncStorage.setItem("sleepData", JSON.stringify(newEntries));
    } catch (e) {}
    if (
      (!targetHours || hours >= targetHours) &&
      habit.lastCompletedDate !== TODAY
    ) {
      await completeHabit(habit.id ?? habit.name);
    }
  };

  const QUALITY_OPTIONS = [
    { value: 1, emoji: "😫", label: t("quality_terrible") },
    { value: 2, emoji: "😔", label: t("quality_poor") },
    { value: 3, emoji: "😐", label: t("quality_ok") },
    { value: 4, emoji: "😊", label: t("quality_good") },
    { value: 5, emoji: "😴", label: t("quality_great") },
  ];

  const hours = calcHours();

  // Last 7 days chart
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().split("T")[0];
    return {
      key,
      label: d.toLocaleDateString("en", { weekday: "short" }),
      hours: entries[key]?.hours || 0,
      isToday: key === new Date().toISOString().split("T")[0],
    };
  });

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("sleep_log")}</Text>
      {targetHours > 0 && (
        <View style={styles.sleepGoalRow}>
          <Ionicons name="moon-outline" size={16} color="#6D28D9" />
          <Text style={styles.sleepGoalText}>
            {t("target_sleep").replace("{{h}}", targetHours)}
          </Text>
        </View>
      )}

      {/* Bedtime & Wake pickers */}
      <View style={styles.sleepTimeRow}>
        <View style={styles.sleepTimeBox}>
          <Text style={styles.sleepTimeLabel}>{t("bedtime")}</Text>
          <View style={styles.sleepTimePicker}>
            <TouchableOpacity
              onPress={() => setBedHour((h) => (h - 1 + 24) % 24)}
              style={styles.sleepArrow}
            >
              <Text style={styles.sleepArrowText}>▲</Text>
            </TouchableOpacity>
            <Text style={styles.sleepTimeValue}>
              {String(bedHour).padStart(2, "0")}:
              {String(bedMin).padStart(2, "0")}
            </Text>
            <TouchableOpacity
              onPress={() => setBedHour((h) => (h + 1) % 24)}
              style={styles.sleepArrow}
            >
              <Text style={styles.sleepArrowText}>▼</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.sleepMinRow}>
            {[0, 15, 30, 45].map((m) => (
              <TouchableOpacity
                key={m}
                style={[
                  styles.sleepMinChip,
                  bedMin === m && styles.sleepMinChipActive,
                ]}
                onPress={() => setBedMin(m)}
              >
                <Text
                  style={[
                    styles.sleepMinText,
                    bedMin === m && styles.sleepMinTextActive,
                  ]}
                >
                  :{String(m).padStart(2, "0")}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View style={styles.sleepTimeBox}>
          <Text style={styles.sleepTimeLabel}>{t("wake_up")}</Text>
          <View style={styles.sleepTimePicker}>
            <TouchableOpacity
              onPress={() => setWakeHour((h) => (h - 1 + 24) % 24)}
              style={styles.sleepArrow}
            >
              <Text style={styles.sleepArrowText}>▲</Text>
            </TouchableOpacity>
            <Text style={styles.sleepTimeValue}>
              {String(wakeHour).padStart(2, "0")}:
              {String(wakeMin).padStart(2, "0")}
            </Text>
            <TouchableOpacity
              onPress={() => setWakeHour((h) => (h + 1) % 24)}
              style={styles.sleepArrow}
            >
              <Text style={styles.sleepArrowText}>▼</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.sleepMinRow}>
            {[0, 15, 30, 45].map((m) => (
              <TouchableOpacity
                key={m}
                style={[
                  styles.sleepMinChip,
                  wakeMin === m && styles.sleepMinChipActive,
                ]}
                onPress={() => setWakeMin(m)}
              >
                <Text
                  style={[
                    styles.sleepMinText,
                    wakeMin === m && styles.sleepMinTextActive,
                  ]}
                >
                  :{String(m).padStart(2, "0")}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      <View style={styles.sleepHoursPreview}>
        <Text style={styles.sleepHoursText}>
          {t("sleep_hours_preview").replace("{{h}}", hours)}
        </Text>
      </View>

      {/* Quality */}
      <Text style={styles.sleepQualityLabel}>{t("sleep_quality")}</Text>
      <View style={styles.sleepQualityRow}>
        {QUALITY_OPTIONS.map((opt) => (
          <TouchableOpacity
            key={opt.value}
            style={[
              styles.sleepQualityBtn,
              quality === opt.value && styles.sleepQualityBtnActive,
            ]}
            onPress={() => setQuality(opt.value)}
          >
            <Text style={styles.sleepQualityEmoji}>{opt.emoji}</Text>
            <Text
              style={[
                styles.sleepQualityText,
                quality === opt.value && styles.sleepQualityTextActive,
              ]}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.sleepSaveBtn, !quality && { opacity: 0.4 }]}
        onPress={saveToday}
        disabled={!quality}
      >
        <Text style={styles.sleepSaveBtnText}>
          {savedToday ? t("update_sleep") : t("save_sleep")}
        </Text>
      </TouchableOpacity>

      {/* Mini week chart */}
      <View style={styles.sleepChart}>
        {last7.map((d, i) => {
          const barH = d.hours ? Math.max((d.hours / 10) * 50, 4) : 4;
          return (
            <View key={i} style={styles.sleepChartCol}>
              {d.hours > 0 && (
                <Text style={styles.sleepChartHours}>{d.hours}h</Text>
              )}
              <View style={styles.sleepChartTrack}>
                <View
                  style={[
                    styles.sleepChartBar,
                    {
                      height: barH,
                      backgroundColor: d.isToday
                        ? "#6D28D9"
                        : d.hours >= 7
                          ? "#A78BFA"
                          : d.hours > 0
                            ? "#F9A8D4"
                            : "#E5E7EB",
                    },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.sleepChartDay,
                  d.isToday && { color: "#6D28D9", fontWeight: "700" },
                ]}
              >
                {d.label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Finance Tracker
// ─────────────────────────────────────────────────────────────
function FinanceTracker({ habit }) {
  const { t } = useLanguage();
  const [expenses, setExpenses] = useState([]);
  const [savings, setSavings] = useState(0);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseLabel, setExpenseLabel] = useState("");
  const [expenseCategory, setExpenseCategory] = useState("Food");
  const [addSavingsAmount, setAddSavingsAmount] = useState("");
  const [showAddSavings, setShowAddSavings] = useState(false);

  const monthlyBudget = parseFloat(habit?.params?.monthlyBudget || 0);
  const savingsGoal = parseFloat(habit?.params?.savingsGoal || 0);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(`finance_${habit.name}`);
      if (!stored) return;
      const data = JSON.parse(stored);
      setExpenses(data.expenses || []);
      setSavings(data.savings || 0);
    } catch (e) {}
  };

  const saveData = async (newExpenses, newSavings) => {
    try {
      await AsyncStorage.setItem(
        `finance_${habit.name}`,
        JSON.stringify({
          expenses: newExpenses,
          savings: newSavings ?? savings,
        }),
      );
    } catch (e) {}
  };

  const addExpense = async () => {
    const amount = parseFloat(expenseAmount);
    if (!amount || !expenseLabel.trim()) return;
    const expense = {
      id: Date.now().toString(),
      amount,
      label: expenseLabel.trim(),
      category: expenseCategory,
      date: TODAY,
    };
    const newExpenses = [expense, ...expenses];
    setExpenses(newExpenses);
    await saveData(newExpenses, savings);
    setExpenseAmount("");
    setExpenseLabel("");
    setShowAddExpense(false);
  };

  const addSavings = async () => {
    const amount = parseFloat(addSavingsAmount);
    if (!amount) return;
    const newSavings = savings + amount;
    setSavings(newSavings);
    await saveData(expenses, newSavings);
    setAddSavingsAmount("");
    setShowAddSavings(false);
  };

  const deleteExpense = async (id) => {
    const newExpenses = expenses.filter((e) => e.id !== id);
    setExpenses(newExpenses);
    await saveData(newExpenses, savings);
  };

  // This month expenses
  const thisMonth = new Date().toLocaleDateString("en", {
    month: "long",
    year: "numeric",
  });
  const monthExpenses = expenses.filter((e) => {
    const d = new Date(e.date);
    const now = new Date();
    return (
      d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    );
  });
  const totalSpent = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const remaining = monthlyBudget - totalSpent;
  const budgetProgress =
    monthlyBudget > 0 ? Math.min(totalSpent / monthlyBudget, 1) : 0;
  const savingsProgress =
    savingsGoal > 0 ? Math.min(savings / savingsGoal, 1) : 0;

  // Months to goal
  const avgMonthlyExpenses = monthExpenses.length > 0 ? totalSpent : 0;
  const monthlyCanSave =
    monthlyBudget > 0 ? Math.max(monthlyBudget - avgMonthlyExpenses, 0) : 0;
  const monthsToGoal =
    savingsGoal > 0 && monthlyCanSave > 0
      ? Math.ceil((savingsGoal - savings) / monthlyCanSave)
      : null;

  const CATEGORIES = [
    "Food",
    "Transport",
    "Entertainment",
    "Shopping",
    "Bills",
    "Health",
    "Other",
  ];
  const CAT_COLORS = {
    Food: "#F59E0B",
    Transport: "#3B82F6",
    Entertainment: "#8B5CF6",
    Shopping: "#EC4899",
    Bills: "#EF4444",
    Health: "#10B981",
    Other: "#6B7280",
  };

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("finance_tracker")}</Text>

      {/* Budget overview */}
      {monthlyBudget > 0 && (
        <View style={styles.financeOverview}>
          <View style={styles.financeStatRow}>
            <View style={styles.financeStat}>
              <Text style={styles.financeStatValue}>
                {totalSpent.toFixed(0)} RON
              </Text>
              <Text style={styles.financeStatLabel}>{t("spent_month")}</Text>
            </View>
            <View style={styles.financeStat}>
              <Text
                style={[
                  styles.financeStatValue,
                  { color: remaining >= 0 ? "#10B981" : "#EF4444" },
                ]}
              >
                {Math.abs(remaining).toFixed(0)} RON
              </Text>
              <Text style={styles.financeStatLabel}>
                {remaining >= 0 ? t("remaining") : t("over_budget")}
              </Text>
            </View>
          </View>
          <View style={styles.financeBarBg}>
            <View
              style={[
                styles.financeBarFill,
                {
                  width: `${budgetProgress * 100}%`,
                  backgroundColor:
                    budgetProgress > 0.9
                      ? "#EF4444"
                      : budgetProgress > 0.7
                        ? "#F59E0B"
                        : "#10B981",
                },
              ]}
            />
          </View>
          <Text style={styles.financeBarLabel}>
            {Math.round(budgetProgress * 100)}% {t("budget_of").replace("{{n}}", monthlyBudget)}
          </Text>
        </View>
      )}

      {/* Savings goal */}
      {savingsGoal > 0 && (
        <View style={styles.financeSavingsCard}>
          <View style={styles.financeSavingsRow}>
            <Text style={styles.financeSavingsTitle}>{t("savings_goal")}</Text>
            <Text style={styles.financeSavingsAmount}>
              {savings.toFixed(0)} / {savingsGoal} RON
            </Text>
          </View>
          <View style={styles.financeBarBg}>
            <View
              style={[
                styles.financeBarFill,
                {
                  width: `${savingsProgress * 100}%`,
                  backgroundColor: "#6D28D9",
                },
              ]}
            />
          </View>
          {monthsToGoal !== null && (
            <Text style={styles.financeMonthsToGoal}>
              {monthlyCanSave > 0
                ? t("months_to_goal").replace("{{n}}", monthsToGoal)
                : t("set_budget_projection")}
            </Text>
          )}
          <TouchableOpacity
            style={styles.addSavingsBtn}
            onPress={() => setShowAddSavings(!showAddSavings)}
          >
            <Ionicons name="add-circle-outline" size={16} color="#6D28D9" />
            <Text style={styles.addSavingsBtnText}>{t("add_savings")}</Text>
          </TouchableOpacity>
          {showAddSavings && (
            <View style={styles.addSavingsForm}>
              <TextInput
                style={styles.savingsInput}
                keyboardType="numeric"
                placeholder={t("amount") + " (RON)"}
                placeholderTextColor="#bbb"
                value={addSavingsAmount}
                onChangeText={setAddSavingsAmount}
              />
              <TouchableOpacity
                style={styles.savingsSaveBtn}
                onPress={addSavings}
              >
                <Text style={styles.savingsSaveBtnText}>{t("save")}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* Add expense */}
      <TouchableOpacity
        style={styles.addExpenseBtn}
        onPress={() => setShowAddExpense(!showAddExpense)}
      >
        <Ionicons
          name={showAddExpense ? "chevron-up" : "add-circle-outline"}
          size={18}
          color="#EF4444"
        />
        <Text style={styles.addExpenseBtnText}>
          {showAddExpense ? t("cancel_btn") : t("add_expense")}
        </Text>
      </TouchableOpacity>

      {showAddExpense && (
        <View style={styles.addExpenseForm}>
          <View style={styles.expenseFormRow}>
            <TextInput
              style={[styles.expenseInput, { flex: 1 }]}
              keyboardType="numeric"
              placeholder={t("amount")}
              placeholderTextColor="#bbb"
              value={expenseAmount}
              onChangeText={setExpenseAmount}
            />
            <TextInput
              style={[styles.expenseInput, { flex: 2, marginLeft: 8 }]}
              placeholder={t("description")}
              placeholderTextColor="#bbb"
              value={expenseLabel}
              onChangeText={setExpenseLabel}
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginBottom: 10 }}
          >
            <View style={{ flexDirection: "row", gap: 6 }}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.catChip,
                    {
                      borderColor: CAT_COLORS[cat],
                      backgroundColor:
                        expenseCategory === cat ? CAT_COLORS[cat] : "white",
                    },
                  ]}
                  onPress={() => setExpenseCategory(cat)}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      {
                        color:
                          expenseCategory === cat ? "white" : CAT_COLORS[cat],
                      },
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
          <TouchableOpacity style={styles.expenseSaveBtn} onPress={addExpense}>
            <Text style={styles.expenseSaveBtnText}>{t("add_expense")}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Recent expenses */}
      {monthExpenses.length > 0 && (
        <View style={styles.expenseList}>
          <Text style={styles.expenseListTitle}>{t("this_month")} ({thisMonth})</Text>
          {monthExpenses.slice(0, 8).map((expense) => (
            <View key={expense.id} style={styles.expenseRow}>
              <View
                style={[
                  styles.expenseCatDot,
                  {
                    backgroundColor: CAT_COLORS[expense.category] || "#6B7280",
                  },
                ]}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.expenseLabel}>{expense.label}</Text>
                <Text style={styles.expenseCat}>{expense.category}</Text>
              </View>
              <Text style={styles.expenseAmount}>{expense.amount} RON</Text>
              <TouchableOpacity
                onPress={() => deleteExpense(expense.id)}
                style={{ marginLeft: 8 }}
              >
                <Ionicons name="trash-outline" size={14} color="#D1D5DB" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Countable Tracker
// ─────────────────────────────────────────────────────────────
function CountableTracker({ habit, paramDef }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [count, setCount] = useState(0);
  const target = parseInt(habit?.params?.[paramDef.key] || 1);
  const storageKey = `dailyCount_${habit.name}`;

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(storageKey);
      if (!stored) return;
      const data = JSON.parse(stored);
      if (data.date === TODAY) setCount(data.count || 0);
      else setCount(0);
    } catch (e) {}
  };

  const save = async (newCount) => {
    try {
      await AsyncStorage.setItem(
        storageKey,
        JSON.stringify({ count: newCount, date: TODAY }),
      );
    } catch (e) {}
  };

  const handleAdd = async () => {
    const newCount = count + 1;
    setCount(newCount);
    await save(newCount);
    if (newCount >= target && habit.lastCompletedDate !== TODAY)
      await completeHabit(habit.id ?? habit.name);
  };

  const handleRemove = async () => {
    if (count === 0) return;
    const newCount = count - 1;
    setCount(newCount);
    await save(newCount);
  };

  const isDone = count >= target;

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>
        {t("today")} — {paramDef.label.toLowerCase()}
      </Text>
      <View style={styles.circlesRow}>
        {Array.from({ length: Math.min(target, 20) }).map((_, i) => (
          <View
            key={i}
            style={[styles.circle, i < count && styles.circleFilled]}
          >
            {i < count && <Ionicons name="checkmark" size={16} color="white" />}
          </View>
        ))}
      </View>
      <Text style={styles.countDisplay}>
        <Text style={[styles.countCurrent, isDone && { color: "#10B981" }]}>
          {count}
        </Text>
        {" / "}
        <Text style={styles.countTarget}>{target}</Text>
        {paramDef.unit ? (
          <Text style={styles.countUnit}> {paramDef.unit}</Text>
        ) : null}
      </Text>
      {isDone && (
        <View style={styles.doneBadge}>
          <Text style={styles.doneBadgeText}>{t("goal_reached_today")}</Text>
        </View>
      )}
      <View style={styles.countBtns}>
        <TouchableOpacity
          style={[
            styles.countBtn,
            styles.countBtnMinus,
            count === 0 && { opacity: 0.3 },
          ]}
          onPress={handleRemove}
          disabled={count === 0}
        >
          <Text style={styles.countBtnTextMinus}>−</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.countBtnPlus} onPress={handleAdd}>
          <Text style={styles.countBtnTextPlus}>{t("add_one")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Duration Tracker
// ─────────────────────────────────────────────────────────────
function DurationTracker({ habit, paramDef }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [done, setDone] = useState(false);
  const storageKey = `dailyDone_${habit.name}`;
  const target = habit?.params?.[paramDef.key];
  const unit = paramDef.unit || "";

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(storageKey);
      if (!stored) return;
      const data = JSON.parse(stored);
      if (data.date === TODAY) setDone(data.done || false);
      else setDone(false);
    } catch (e) {}
  };

  const handleDone = async () => {
    const newDone = !done;
    setDone(newDone);
    try {
      await AsyncStorage.setItem(
        storageKey,
        JSON.stringify({ done: newDone, date: TODAY }),
      );
    } catch (e) {}
    if (newDone && habit.lastCompletedDate !== TODAY)
      await completeHabit(habit.id ?? habit.name);
  };

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("today_session")}</Text>
      {target && (
        <View style={styles.durationGoalRow}>
          <Ionicons name="time-outline" size={18} color="#7C3AED" />
          <Text style={styles.durationGoalText}>
            {t("goal_label").replace("{{n}}", target).replace("{{unit}}", unit)}
          </Text>
        </View>
      )}
      <TouchableOpacity
        style={[styles.doneBtn, done && styles.doneBtnActive]}
        onPress={handleDone}
        activeOpacity={0.8}
      >
        <Ionicons
          name={done ? "checkmark-circle" : "ellipse-outline"}
          size={26}
          color={done ? "white" : "#7C3AED"}
        />
        <Text style={[styles.doneBtnText, done && styles.doneBtnTextActive]}>
          {done ? t("done_today") : t("mark_done")}
        </Text>
      </TouchableOpacity>
      {done && (
        <Text style={styles.doneSubtext}>{t("great_job")}</Text>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Simple Tracker
// ─────────────────────────────────────────────────────────────
function SimpleTracker({ habit }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [status, setStatus] = useState(null);
  const storageKey = `dailySimple_${habit.name}`;

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(storageKey);
      if (!stored) return;
      const data = JSON.parse(stored);
      if (data.date === TODAY) setStatus(data.status || null);
      else setStatus(null);
    } catch (e) {}
  };

  const handleStatus = async (newStatus) => {
    const val = status === newStatus ? null : newStatus;
    setStatus(val);
    try {
      await AsyncStorage.setItem(
        storageKey,
        JSON.stringify({ status: val, date: TODAY }),
      );
    } catch (e) {}
    if (val === "done" && habit.lastCompletedDate !== TODAY)
      await completeHabit(habit.id ?? habit.name);
  };

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("how_today")}</Text>
      <View style={styles.simpleBtns}>
        <TouchableOpacity
          style={[
            styles.simpleBtn,
            styles.simpleBtnDone,
            status === "done" && styles.simpleBtnDoneActive,
          ]}
          onPress={() => handleStatus("done")}
          activeOpacity={0.8}
        >
          <Text style={styles.simpleBtnIcon}>✓</Text>
          <Text
            style={[
              styles.simpleBtnText,
              status === "done" && { color: "white" },
            ]}
          >
            {t("done_btn")}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.simpleBtn,
            styles.simpleBtnFail,
            status === "failed" && styles.simpleBtnFailActive,
          ]}
          onPress={() => handleStatus("failed")}
          activeOpacity={0.8}
        >
          <Text style={styles.simpleBtnIcon}>✗</Text>
          <Text
            style={[
              styles.simpleBtnText,
              status === "failed" && { color: "white" },
            ]}
          >
            {t("didnt_manage")}
          </Text>
        </TouchableOpacity>
      </View>
      {status === "done" && (
        <Text style={styles.simpleMsg}>{t("amazing_streak")}</Text>
      )}
      {status === "failed" && (
        <Text style={[styles.simpleMsg, { color: "#EF4444" }]}>
          {t("ok_tomorrow")}
        </Text>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Main HabitDetails screen
// ─────────────────────────────────────────────────────────────
export default function HabitDetails() {
  const { habitName } = useLocalSearchParams();
  const { habits } = useHabits();
  const { t } = useLanguage();

  const habitDef = ALL_HABITS.find((h) => h.name === habitName);
  const savedHabit = habits.find((h) => h.name === habitName);

  const emoji = habitDef?.emoji || savedHabit?.emoji || "⭐";
  const category = habitDef?.category || "";
  const paramDefs = habitDef?.params || [];
  const trackerType = habitDef?.trackerType || null;

  const streak = savedHabit?.streak || 0;
  const daysLeft = savedHabit?.daysLeft ?? 0;
  const goalDays = savedHabit?.goalDays || 30;
  const savedParams = savedHabit?.params || {};

  const daysCompleted = goalDays - daysLeft;
  const progressPct =
    goalDays > 0 ? Math.round((daysCompleted / goalDays) * 100) : 0;

  // Detect tracker
  const isWater =
    trackerType === "water" || habitName?.toLowerCase().includes("water");
  const isSmoking =
    trackerType === "smoking" || habitName?.toLowerCase().includes("smok");
  const isFasting = trackerType === "fasting";
  const isTasks = trackerType === "tasks";
  const isLanguage = trackerType === "language";
  const isSleep = trackerType === "sleep";
  const isFinance = trackerType === "finance";
  const isSpecial =
    isWater ||
    isSmoking ||
    isFasting ||
    isTasks ||
    isLanguage ||
    isSleep ||
    isFinance;

  const firstParam = paramDefs.find((p) => p.key !== "days");
  const isCountable =
    firstParam &&
    [
      "timesPerDay",
      "mealsPerDay",
      "steps",
      "laps",
      "pages",
      "tasks",
      "items",
      "maxCups",
      "maxSugar",
      "maxDrinks",
      "maxMinutes",
    ].includes(firstParam.key);
  const isDuration =
    firstParam &&
    ["duration", "minutes", "hours", "distance"].includes(firstParam.key);
  const isSimple = !firstParam || (!isCountable && !isDuration);

  return (
    <LinearGradient
      colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color="#9B72CF" />
          <Text style={styles.backText}>{t("back")}</Text>
        </TouchableOpacity>

        <Text style={styles.emoji}>{emoji}</Text>
        <Text style={styles.title}>{habitName}</Text>
        {category ? <Text style={styles.category}>{category}</Text> : null}

        {savedHabit && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("progress_card")}</Text>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{streak}</Text>
                <Text style={styles.statLabel}>{t("streak_label")}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{daysCompleted}</Text>
                <Text style={styles.statLabel}>{t("done_label")}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{daysLeft}</Text>
                <Text style={styles.statLabel}>{t("left_label")}</Text>
              </View>
            </View>
            <View style={styles.barBg}>
              <View style={[styles.barFill, { width: `${progressPct}%` }]} />
            </View>
            <Text style={styles.barLabel}>
              {progressPct}% {t("complete_label")} · {goalDays} {t("days_unit")}
            </Text>
            {paramDefs
              .filter((p) => p.key !== "days" && savedParams[p.key])
              .map((p) => (
                <View key={p.key} style={styles.paramRow}>
                  <Text style={styles.paramLabel}>{p.label}</Text>
                  <Text style={styles.paramValue}>
                    {savedParams[p.key]}
                    {p.unit ? ` ${p.unit}` : ""}
                  </Text>
                </View>
              ))}
          </View>
        )}

        {savedHabit && isWater && <WaterTracker habit={savedHabit} />}
        {savedHabit && isSmoking && <SmokingTracker habit={savedHabit} />}
        {savedHabit && isFasting && <FastingTracker habit={savedHabit} />}
        {savedHabit && isTasks && <TasksTracker habit={savedHabit} />}
        {savedHabit && isLanguage && <LanguageTracker habit={savedHabit} />}
        {savedHabit && isSleep && <SleepTrackerEmbed habit={savedHabit} />}
        {savedHabit && isFinance && <FinanceTracker habit={savedHabit} />}
        {savedHabit && !isSpecial && isCountable && (
          <CountableTracker habit={savedHabit} paramDef={firstParam} />
        )}
        {savedHabit && !isSpecial && isDuration && (
          <DurationTracker habit={savedHabit} paramDef={firstParam} />
        )}
        {savedHabit && !isSpecial && isSimple && (
          <SimpleTracker habit={savedHabit} />
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </LinearGradient>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 22,
    paddingBottom: 20,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginBottom: 20,
  },
  backText: {
    fontSize: 17,
    color: "#9B72CF",
    fontWeight: "600",
    marginLeft: 2,
  },
  emoji: { fontSize: 60, marginBottom: 10 },
  title: { fontSize: 28, fontWeight: "700", color: "#2F3A4A", marginBottom: 4 },
  category: { color: "#888", marginBottom: 24, fontSize: 14 },
  card: {
    width: "100%",
    backgroundColor: "white",
    padding: 20,
    borderRadius: 25,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 16,
  },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  statBox: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
  },
  statValue: { fontSize: 22, fontWeight: "800", color: "#7C3AED" },
  statLabel: { fontSize: 11, color: "#9CA3AF", marginTop: 2 },
  barBg: {
    width: "100%",
    height: 8,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    marginBottom: 6,
  },
  barFill: { height: "100%", borderRadius: 8, backgroundColor: "#A855F7" },
  barLabel: { fontSize: 12, color: "#9CA3AF", marginBottom: 4 },
  paramRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    marginTop: 4,
  },
  paramLabel: { fontSize: 13, color: "#6B7280" },
  paramValue: { fontSize: 13, fontWeight: "600", color: "#374151" },

  trackerCard: {
    width: "100%",
    backgroundColor: "white",
    padding: 20,
    borderRadius: 25,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 16,
  },
  trackerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 14,
  },

  // Water
  waterProgressRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  waterDrank: { fontSize: 20, fontWeight: "800", color: "#1D4ED8" },
  overGoalText: { fontSize: 14, color: "#10B981" },
  waterGoalText: { fontSize: 13, color: "#9CA3AF" },
  barBgBlue: {
    width: "100%",
    height: 8,
    backgroundColor: "#DBEAFE",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 4,
  },
  barFillBlue: { height: "100%", backgroundColor: "#3B82F6", borderRadius: 99 },
  percentText: {
    fontSize: 12,
    color: "#93C5FD",
    fontWeight: "600",
    marginBottom: 14,
    textAlign: "right",
  },
  cupsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    marginBottom: 6,
  },
  cupsHint: {
    fontSize: 11,
    color: "#9CA3AF",
    textAlign: "center",
    marginBottom: 14,
  },
  quickRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  quickBtn: {
    flex: 1,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  quickBtnText: { fontSize: 13, fontWeight: "700", color: "#2563EB" },
  calcToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "center",
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
  },
  calcToggleText: { fontSize: 13, color: "#2563EB", fontWeight: "600" },
  calcBox: {
    marginTop: 14,
    backgroundColor: "#F8FAFF",
    borderRadius: 14,
    padding: 14,
  },
  calcLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  calcRow: { flexDirection: "row", gap: 8, marginBottom: 6 },
  calcInput: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    color: "#333",
  },
  calcBtn: {
    backgroundColor: "#3B82F6",
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  calcBtnText: { color: "white", fontWeight: "700", fontSize: 14 },
  calcHint: { fontSize: 11, color: "#9CA3AF" },

  // Smoking
  smokingStatus: {
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignSelf: "center",
    marginBottom: 20,
  },
  smokingStatusText: { fontSize: 14, fontWeight: "700" },
  smokingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    paddingHorizontal: 8,
  },
  smokingAddBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#FEF2F2",
    borderWidth: 2,
    borderColor: "#FECACA",
    alignItems: "center",
    justifyContent: "center",
  },
  smokingAddIcon: { fontSize: 24, marginBottom: 2 },
  smokingAddText: { fontSize: 11, color: "#EF4444", fontWeight: "700" },
  smokingCount: { fontSize: 48, fontWeight: "800", color: "#1F2937" },
  smokingUndoBtn: { alignItems: "center", gap: 3, width: 52 },
  smokingUndoText: { fontSize: 11, color: "#6B7280", fontWeight: "600" },
  targetText: {
    fontSize: 13,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 16,
  },
  weekLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 8,
  },
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingTop: 8,
  },
  weekCol: { alignItems: "center", flex: 1 },
  weekBarTrack: { height: 50, justifyContent: "flex-end", width: "55%" },
  weekBar: { width: "100%", borderRadius: 4 },
  weekCount: { fontSize: 10, color: "#6B7280", marginBottom: 2 },
  weekDay: { fontSize: 10, color: "#9CA3AF", marginTop: 4 },

  // Fasting
  fastingGoalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F5F3FF",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: "flex-start",
    marginBottom: 16,
  },
  fastingGoalText: { fontSize: 13, color: "#7C3AED", fontWeight: "600" },
  fastingTimerBox: {
    backgroundColor: "#F9FAFB",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    marginBottom: 14,
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  fastingTimerBoxActive: { backgroundColor: "#F5F3FF", borderColor: "#A78BFA" },
  fastingTimer: {
    fontSize: 44,
    fontWeight: "800",
    color: "#374151",
    fontVariant: ["tabular-nums"],
  },
  fastingTimerActive: { color: "#6D28D9" },
  fastingGoalReached: {
    fontSize: 14,
    color: "#10B981",
    fontWeight: "700",
    marginTop: 6,
  },
  fastingBarBg: {
    width: "100%",
    height: 8,
    backgroundColor: "#EDE9FE",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 6,
  },
  fastingBarFill: { height: "100%", borderRadius: 99 },
  fastingPercent: {
    fontSize: 12,
    color: "#A78BFA",
    fontWeight: "600",
    marginBottom: 16,
    textAlign: "right",
  },
  fastingBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#7C3AED",
    borderRadius: 16,
    paddingVertical: 14,
    marginBottom: 14,
  },
  fastingBtnStop: { backgroundColor: "#EF4444" },
  fastingBtnText: { color: "white", fontSize: 16, fontWeight: "700" },
  fastingHistory: {
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 14,
  },
  fastingHistoryTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 8,
  },
  fastingHistoryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  fastingHistoryDate: { fontSize: 12, color: "#9CA3AF" },
  fastingHistoryDur: { fontSize: 13, fontWeight: "700" },

  // Tasks
  tasksHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  tasksProgress: { fontSize: 13, color: "#7C3AED", fontWeight: "700" },
  addTaskBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#F5F3FF",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 12,
  },
  addTaskBtnText: { fontSize: 13, color: "#7C3AED", fontWeight: "600" },
  addTaskForm: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  taskInput: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 10,
  },
  priorityRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  priorityChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
  },
  priorityChipText: { fontSize: 12, fontWeight: "700" },
  deadlineInput: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 10,
  },
  saveTaskBtn: {
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  saveTaskBtnText: { color: "white", fontWeight: "700", fontSize: 14 },
  tasksEmpty: {
    fontSize: 13,
    color: "#9CA3AF",
    textAlign: "center",
    paddingVertical: 20,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  taskRowDone: { opacity: 0.5 },
  taskCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#A855F7",
    alignItems: "center",
    justifyContent: "center",
  },
  taskCheckDone: { backgroundColor: "#A855F7", borderColor: "#A855F7" },
  taskText: { fontSize: 14, fontWeight: "600", color: "#1F2937" },
  taskTextDone: { textDecorationLine: "line-through", color: "#9CA3AF" },
  taskMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  priorityDot: { width: 6, height: 6, borderRadius: 3 },
  taskMetaText: { fontSize: 11, color: "#9CA3AF" },
  taskDeadline: { fontSize: 11, color: "#9CA3AF" },

  // Language
  langGoal: { fontSize: 13, color: "#9CA3AF", marginBottom: 14 },
  langCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  langHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  langEmoji: { fontSize: 24 },
  langName: { fontSize: 15, fontWeight: "700", color: "#1F2937" },
  langStreak: { fontSize: 11, color: "#9CA3AF" },
  langMinutes: { fontSize: 13, fontWeight: "700", color: "#7C3AED" },
  langBar: {
    height: 6,
    backgroundColor: "#E5E7EB",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 10,
  },
  langBarFill: { height: "100%", backgroundColor: "#A855F7", borderRadius: 99 },
  langBtns: { flexDirection: "row", gap: 6 },
  langBtn: {
    flex: 1,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
  },
  langBtnText: { fontSize: 12, fontWeight: "700", color: "#7C3AED" },
  addLangBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#F5F3FF",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 4,
  },
  addLangBtnText: { fontSize: 13, color: "#7C3AED", fontWeight: "600" },
  addLangForm: { flexDirection: "row", gap: 8, marginTop: 10 },
  langInput: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  addLangSave: {
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  addLangSaveText: { color: "white", fontWeight: "700", fontSize: 14 },

  // Sleep
  sleepGoalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F5F3FF",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: "flex-start",
    marginBottom: 16,
  },
  sleepGoalText: { fontSize: 13, color: "#6D28D9", fontWeight: "600" },
  sleepTimeRow: { flexDirection: "row", gap: 12, marginBottom: 14 },
  sleepTimeBox: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderRadius: 14,
    padding: 12,
  },
  sleepTimeLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 8,
    textAlign: "center",
  },
  sleepTimePicker: { alignItems: "center", marginBottom: 8 },
  sleepArrow: { paddingVertical: 4 },
  sleepArrowText: { fontSize: 16, color: "#A78BFA" },
  sleepTimeValue: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1F2937",
    marginVertical: 4,
  },
  sleepMinRow: { flexDirection: "row", gap: 4 },
  sleepMinChip: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "white",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  sleepMinChipActive: { backgroundColor: "#6D28D9", borderColor: "#6D28D9" },
  sleepMinText: { fontSize: 10, color: "#6B7280", fontWeight: "600" },
  sleepMinTextActive: { color: "white" },
  sleepHoursPreview: {
    backgroundColor: "#EDE9FE",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: "center",
    marginBottom: 14,
  },
  sleepHoursText: { fontSize: 14, color: "#6D28D9" },
  sleepHoursBold: { fontWeight: "800", fontSize: 18 },
  sleepQualityLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 10,
  },
  sleepQualityRow: { flexDirection: "row", gap: 6, marginBottom: 16 },
  sleepQualityBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  sleepQualityBtnActive: { backgroundColor: "#6D28D9", borderColor: "#6D28D9" },
  sleepQualityEmoji: { fontSize: 18, marginBottom: 3 },
  sleepQualityText: { fontSize: 9, color: "#9CA3AF", fontWeight: "500" },
  sleepQualityTextActive: { color: "white" },
  sleepSaveBtn: {
    backgroundColor: "#6D28D9",
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
    marginBottom: 16,
  },
  sleepSaveBtnText: { color: "white", fontWeight: "700", fontSize: 15 },
  sleepChart: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingTop: 8,
  },
  sleepChartCol: { alignItems: "center", flex: 1 },
  sleepChartTrack: { height: 50, justifyContent: "flex-end", width: "60%" },
  sleepChartBar: { width: "100%", borderRadius: 4 },
  sleepChartHours: { fontSize: 9, color: "#6B7280", marginBottom: 2 },
  sleepChartDay: { fontSize: 10, color: "#9CA3AF", marginTop: 4 },

  // Finance
  financeOverview: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  financeStatRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  financeStat: { flex: 1, alignItems: "center" },
  financeStatValue: { fontSize: 20, fontWeight: "800", color: "#1F2937" },
  financeStatLabel: { fontSize: 11, color: "#9CA3AF", marginTop: 2 },
  financeBarBg: {
    width: "100%",
    height: 8,
    backgroundColor: "#E5E7EB",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 6,
  },
  financeBarFill: { height: "100%", borderRadius: 99 },
  financeBarLabel: { fontSize: 11, color: "#9CA3AF" },
  financeSavingsCard: {
    backgroundColor: "#F5F3FF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  financeSavingsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  financeSavingsTitle: { fontSize: 14, fontWeight: "700", color: "#6D28D9" },
  financeSavingsAmount: { fontSize: 13, fontWeight: "700", color: "#6D28D9" },
  financeMonthsToGoal: {
    fontSize: 12,
    color: "#7C3AED",
    marginTop: 6,
    marginBottom: 10,
  },
  addSavingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "white",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#C4B5FD",
  },
  addSavingsBtnText: { fontSize: 12, color: "#6D28D9", fontWeight: "600" },
  addSavingsForm: { flexDirection: "row", gap: 8, marginTop: 10 },
  savingsInput: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  savingsSaveBtn: {
    backgroundColor: "#6D28D9",
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  savingsSaveBtnText: { color: "white", fontWeight: "700", fontSize: 13 },
  addExpenseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  addExpenseBtnText: { fontSize: 13, color: "#EF4444", fontWeight: "600" },
  addExpenseForm: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  expenseFormRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  expenseInput: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  catChipText: { fontSize: 11, fontWeight: "600" },
  expenseSaveBtn: {
    backgroundColor: "#EF4444",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  expenseSaveBtnText: { color: "white", fontWeight: "700", fontSize: 14 },
  expenseList: { borderTopWidth: 1, borderTopColor: "#F3F4F6", paddingTop: 12 },
  expenseListTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 8,
  },
  expenseRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F9FAFB",
  },
  expenseCatDot: { width: 10, height: 10, borderRadius: 5 },
  expenseLabel: { fontSize: 13, fontWeight: "600", color: "#1F2937" },
  expenseCat: { fontSize: 11, color: "#9CA3AF" },
  expenseAmount: { fontSize: 14, fontWeight: "700", color: "#1F2937" },

  // Countable
  circlesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginBottom: 16,
  },
  circle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F3F4F6",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
  },
  circleFilled: { backgroundColor: "#A855F7", borderColor: "#A855F7" },
  countDisplay: {
    textAlign: "center",
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 8,
  },
  countCurrent: { fontSize: 32, fontWeight: "800", color: "#7C3AED" },
  countTarget: { fontSize: 20, fontWeight: "700", color: "#9CA3AF" },
  countUnit: { fontSize: 14, color: "#9CA3AF" },
  doneBadge: {
    backgroundColor: "#D1FAE5",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignSelf: "center",
    marginBottom: 14,
  },
  doneBadgeText: { fontSize: 14, color: "#059669", fontWeight: "700" },
  countBtns: { flexDirection: "row", gap: 10, marginTop: 14 },
  countBtn: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  countBtnMinus: {
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  countBtnTextMinus: {
    fontSize: 26,
    color: "#6B7280",
    fontWeight: "300",
    lineHeight: 30,
  },
  countBtnPlus: {
    flex: 1,
    height: 52,
    borderRadius: 16,
    backgroundColor: "#7C3AED",
    alignItems: "center",
    justifyContent: "center",
  },
  countBtnTextPlus: { fontSize: 16, color: "white", fontWeight: "700" },

  // Duration
  durationGoalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F5F3FF",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
    alignSelf: "flex-start",
  },
  durationGoalText: { fontSize: 14, color: "#7C3AED", fontWeight: "600" },
  doneBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderWidth: 2,
    borderColor: "#A855F7",
    borderRadius: 18,
    paddingVertical: 16,
    backgroundColor: "white",
  },
  doneBtnActive: { backgroundColor: "#7C3AED", borderColor: "#7C3AED" },
  doneBtnText: { fontSize: 17, fontWeight: "700", color: "#7C3AED" },
  doneBtnTextActive: { color: "white" },
  doneSubtext: {
    textAlign: "center",
    fontSize: 13,
    color: "#10B981",
    marginTop: 12,
    fontWeight: "500",
  },

  // Simple
  simpleBtns: { flexDirection: "row", gap: 12, marginBottom: 14 },
  simpleBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    borderRadius: 18,
    borderWidth: 2,
    gap: 6,
  },
  simpleBtnDone: { borderColor: "#10B981", backgroundColor: "#F0FDF4" },
  simpleBtnDoneActive: { backgroundColor: "#10B981", borderColor: "#10B981" },
  simpleBtnFail: { borderColor: "#EF4444", backgroundColor: "#FEF2F2" },
  simpleBtnFailActive: { backgroundColor: "#EF4444", borderColor: "#EF4444" },
  simpleBtnIcon: { fontSize: 24, color: "white" },
  simpleBtnText: { fontSize: 15, fontWeight: "700", color: "#374151" },
  simpleMsg: {
    textAlign: "center",
    fontSize: 14,
    color: "#10B981",
    fontWeight: "500",
  },
});
