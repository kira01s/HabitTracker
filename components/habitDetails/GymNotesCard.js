import { StyleSheet, Text, TextInput, View } from "react-native";
import { useState } from "react";

import { useHabits } from "../../context/HabitContext";

const GYM_DAY_FULL = {
  Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday",
  Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday",
};
const GYM_TODAY = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date().getDay()];

export function GymNotesCard({ habit, editMode }) {
  const { updateHabit } = useHabits();
  const scheduleDays = habit?.params?.scheduleDays;
  if (!scheduleDays || scheduleDays.length === 0) return null;

  const gymNotes = habit?.params?.gymNotes || {};
  const [notes, setNotes] = useState({ ...gymNotes });

  const save = async (day, value) => {
    const updated = { ...notes, [day]: value };
    setNotes(updated);
    await updateHabit(habit.id ?? habit.name, {
      params: { ...habit.params, gymNotes: updated },
    });
  };

  return (
    <View style={styles.gymCard}>
      <Text style={styles.gymCardTitle}>🏋️ Workout Plan</Text>
      {scheduleDays.map((day) => {
        const isToday = day === GYM_TODAY;
        const note = notes[day] || "";
        return (
          <View key={day} style={[styles.gymDayRow, isToday && styles.gymDayRowToday]}>
            <View style={[styles.gymDayBadge, isToday && styles.gymDayBadgeToday]}>
              <Text style={[styles.gymDayLabel, isToday && styles.gymDayLabelToday]}>
                {GYM_DAY_FULL[day]}
              </Text>
              {isToday && <Text style={styles.gymTodayTag}>today</Text>}
            </View>
            {editMode ? (
              <TextInput
                style={styles.gymNoteInput}
                value={note}
                placeholder="e.g. Chest & triceps"
                placeholderTextColor="#C4B5FD"
                onChangeText={(v) => setNotes((n) => ({ ...n, [day]: v }))}
                onBlur={() => save(day, notes[day] || "")}
                returnKeyType="done"
                onSubmitEditing={() => save(day, notes[day] || "")}
              />
            ) : (
              <Text style={[styles.gymNoteText, !note && styles.gymNoteEmpty]}>
                {note || "Not set"}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  gymCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    shadowColor: "#A78BFA",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  gymCardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 14,
  },
  gymDayRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    gap: 12,
  },
  gymDayRowToday: {
    backgroundColor: "#FAF5FF",
    borderRadius: 12,
    paddingHorizontal: 8,
    marginHorizontal: -8,
    borderBottomWidth: 0,
    marginBottom: 1,
  },
  gymDayBadge: {
    width: 90,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  gymDayBadgeToday: {},
  gymDayLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },
  gymDayLabelToday: {
    color: "#7C3AED",
    fontWeight: "700",
  },
  gymTodayTag: {
    fontSize: 10,
    fontWeight: "700",
    color: "#A855F7",
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  gymNoteText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  gymNoteEmpty: {
    color: "#D1D5DB",
    fontStyle: "italic",
    fontWeight: "400",
  },
  gymNoteInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#7C3AED",
    backgroundColor: "#EDE9FE",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
});
