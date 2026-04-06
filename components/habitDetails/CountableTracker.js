import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";

const TODAY = new Date().toDateString();

const PARAM_LABEL_KEYS = {
  "Max cups per day":        "param_max_cups",
  "Challenge duration":      "param_challenge_duration",
  "Healthy meals per day":   "param_meals_per_day",
  "Daily protein goal (g)":  "param_protein_goal",
  "Max sugar per day (g)":   "param_max_sugar",
  "Daily steps goal":        "param_steps_goal",
  "Daily distance goal":     "param_distance_goal",
  "Session duration (min)":  "param_session_duration",
  "Minutes per day":         "param_minutes_per_day",
  "Pages per day":           "param_pages_per_day",
  "Hours per day":           "param_hours_per_day",
  "Times per day":           "param_times_per_day",
  "Times per week":          "param_times_per_week",
  "Laps per session":        "param_laps_per_session",
};

export function CountableTracker({ habit, paramDef }) {
  const { addHabitCount, removeHabitCount, habits } = useHabits();
  const { t } = useLanguage();

  const liveHabit = habits.find(
    (h) => (h.id ?? h.name) === (habit.id ?? habit.name)
  ) || habit;

  const count   = liveHabit.countDate === TODAY ? liveHabit.countToday || 0 : 0;
  const target  = parseInt(habit?.params?.[paramDef.key] || 1);
  const isLimit = paramDef.key.startsWith("max");

  // Goal habit: success = count >= target
  // Limit habit: within = count < target, atLimit = count === target, exceeded = count > target
  const isDone    = !isLimit && count >= target;
  const atLimit   = isLimit && count === target;
  const exceeded  = isLimit && count > target;
  const excess    = exceeded ? count - target : 0;

  const labelKey  = PARAM_LABEL_KEYS[paramDef.label];
  const labelText = labelKey ? t(labelKey) : paramDef.label;

  // Status badge content
  let badgeStyle = null;
  let badgeTextStyle = null;
  let badgeText = null;

  if (isDone) {
    badgeStyle = styles.doneBadge;
    badgeTextStyle = styles.doneBadgeText;
    badgeText = t("goal_reached_today");
  } else if (atLimit) {
    badgeStyle = styles.doneBadge;
    badgeTextStyle = styles.doneBadgeText;
    badgeText = t("limit_at_msg");
  } else if (exceeded) {
    badgeStyle = styles.exceededBadge;
    badgeTextStyle = styles.exceededBadgeText;
    badgeText = t("limit_exceeded_label", { n: excess });
  } else if (isLimit && count > 0) {
    badgeStyle = styles.withinBadge;
    badgeTextStyle = styles.withinBadgeText;
    badgeText = t("limit_within_msg");
  }

  // For limit habits: show target circles (green if filled, empty if not),
  // then overflow circles in red
  const totalCircles = isLimit
    ? Math.min(target + (exceeded ? Math.min(excess, 5) : 0), 25)
    : Math.min(target, 20);

  const getCircleStyle = (i) => {
    if (!isLimit) {
      return i < count ? styles.circleFilled : null;
    }
    // limit habit
    if (i < target) {
      if (i < count) return styles.circleWithin;   // filled green
      return null;                                   // empty
    }
    // excess circles (i >= target)
    return styles.circleExceeded;                   // red
  };

  const getIconName = (i) => {
    if (!isLimit) return "checkmark";
    if (i < target) return "checkmark";
    return "close";
  };

  const isCircleFilled = (i) => {
    if (!isLimit) return i < count;
    if (i < target) return i < count;
    // excess circle: show if this excess dot is within the actual excess
    return exceeded && i - target < excess;
  };

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>
        {t("today")} — {labelText.toLowerCase()}
      </Text>

      <View style={styles.circlesRow}>
        {Array.from({ length: totalCircles }).map((_, i) => {
          const filled = isCircleFilled(i);
          const circleExtra = filled ? getCircleStyle(i) : null;
          return (
            <View key={i} style={[styles.circle, circleExtra]}>
              {filled && (
                <Ionicons name={getIconName(i)} size={16} color="white" />
              )}
            </View>
          );
        })}
        {/* overflow indicator when excess > 5 */}
        {exceeded && excess > 5 && (
          <Text style={styles.overflowLabel}>+{excess - 5}</Text>
        )}
      </View>

      {/* Count display: colored number / neutral target */}
      <Text style={styles.countDisplay}>
        <Text
          style={[
            styles.countCurrent,
            isDone || atLimit || (!isLimit ? false : count > 0 && !exceeded)
              ? { color: "#10B981" }
              : exceeded
              ? { color: "#DC2626" }
              : {},
          ]}
        >
          {count}
        </Text>
        <Text style={styles.countSlash}>{" / "}</Text>
        <Text style={styles.countTarget}>{target}</Text>
        {paramDef.unit ? (
          <Text style={styles.countUnit}> {paramDef.unit}</Text>
        ) : null}
      </Text>

      {badgeText && (
        <View style={badgeStyle}>
          <Text style={badgeTextStyle}>{badgeText}</Text>
        </View>
      )}

      <View style={styles.countBtns}>
        <TouchableOpacity
          style={[
            styles.countBtn,
            styles.countBtnMinus,
            count === 0 && { opacity: 0.3 },
          ]}
          onPress={async () => {
            if (count === 0) return;
            await removeHabitCount(habit.id ?? habit.name);
          }}
          disabled={count === 0}
        >
          <Text style={styles.countBtnTextMinus}>−</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.countBtnPlus, exceeded && styles.countBtnPlusExceeded]}
          onPress={async () => await addHabitCount(habit.id ?? habit.name)}
        >
          <Text style={styles.countBtnTextPlus}>{t("add_one")}</Text>
        </TouchableOpacity>
      </View>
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
  circlesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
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
  circleFilled:   { backgroundColor: "#A855F7", borderColor: "#A855F7" },
  circleWithin:   { backgroundColor: "#10B981", borderColor: "#059669" },
  circleExceeded: { backgroundColor: "#DC2626", borderColor: "#B91C1C" },
  overflowLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#DC2626",
  },
  countDisplay: {
    textAlign: "center",
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 8,
  },
  countCurrent: { fontSize: 32, fontWeight: "800", color: "#7C3AED" },
  countSlash:   { fontSize: 20, color: "#9CA3AF" },
  countTarget:  { fontSize: 20, fontWeight: "700", color: "#9CA3AF" },
  countUnit:    { fontSize: 14, color: "#9CA3AF" },
  doneBadge: {
    backgroundColor: "#D1FAE5",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignSelf: "center",
    marginBottom: 14,
  },
  doneBadgeText: { fontSize: 14, color: "#059669", fontWeight: "700" },
  withinBadge: {
    backgroundColor: "#ECFDF5",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignSelf: "center",
    marginBottom: 14,
  },
  withinBadgeText: { fontSize: 14, color: "#059669", fontWeight: "600" },
  exceededBadge: {
    backgroundColor: "#FEE2E2",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignSelf: "center",
    marginBottom: 14,
  },
  exceededBadgeText: { fontSize: 14, color: "#DC2626", fontWeight: "700" },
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
  countBtnPlusExceeded: { backgroundColor: "#7C3AED" },
  countBtnTextPlus: { fontSize: 16, color: "white", fontWeight: "700" },
});
