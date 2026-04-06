import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";

const TODAY = new Date().toDateString();

export function TasksTracker({ habit }) {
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

const styles = StyleSheet.create({
  trackerCard: {
    width: "100%",
    backgroundColor: "white",
    padding: 20,
    borderRadius: 25,
    shadowColor: "#6D28D9",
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
});
