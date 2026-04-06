import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";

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
export function WaterTracker({ habit }) {
  const { addWaterCup } = useHabits();
  const { t } = useLanguage();
  const [goal, setGoal] = useState(2000);
  const [goalSaved, setGoalSaved] = useState(false); // true = came from calculator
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
      // waterGoal is always the source of truth — never override with stale waterData.goal
      const savedGoal = await AsyncStorage.getItem("waterGoal");
      if (savedGoal) { setGoal(Number(savedGoal)); setGoalSaved(true); }
      const stored = await AsyncStorage.getItem("waterData");
      if (stored) {
        const data = JSON.parse(stored);
        if (data.date === TODAY) {
          const fromHome = habit?.waterDate === TODAY ? habit?.waterTodayMl || 0 : 0;
          setDrank(Math.max(data.drank || 0, fromHome));
        } else {
          const fromHome = habit?.waterDate === TODAY ? habit?.waterTodayMl || 0 : 0;
          setDrank(fromHome);
        }
      } else {
        const fromHome = habit?.waterDate === TODAY ? habit?.waterTodayMl || 0 : 0;
        setDrank(fromHome);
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
      {/* Myth banner + calculator — sus, înainte de hydration */}
      <View style={styles.mythBanner}>
        <Text style={styles.mythText}>{t("water_myth")}</Text>
      </View>
      {goalSaved ? (
        /* Goal already calculated — show it, offer to change */
        <TouchableOpacity
          style={styles.goalSavedBanner}
          onPress={() => setShowCalc(!showCalc)}
          activeOpacity={0.8}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.goalSavedLabel}>{t("water_your_norm")}</Text>
            <Text style={styles.goalSavedVal}>{goal} ml / {t("days_unit_single")}</Text>
          </View>
          <Text style={styles.goalSavedEdit}>{showCalc ? "▲" : t("edit_label")} </Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={styles.calcToggle}
          onPress={() => setShowCalc(!showCalc)}
        >
          <Ionicons name="calculator-outline" size={16} color="#2563EB" />
          <Text style={styles.calcToggleText}>
            {showCalc ? t("hide_calculator") : t("calculate_goal")}
          </Text>
          <Ionicons name={showCalc ? "chevron-up" : "chevron-down"} size={14} color="#2563EB" />
        </TouchableOpacity>
      )}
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

      {/* Separator */}
      <View style={styles.divider} />

      <Text style={styles.trackerTitle}>{t("hydration_today")}</Text>
      <View style={styles.waterProgressRow}>
        <Text style={styles.waterDrank}>
          {drank} ml
          {overGoal && <Text style={styles.overGoalText}>{t("over_goal")}</Text>}
        </Text>
        <Text style={styles.waterGoalText}>{t("home_goal_ml", { n: goal })}</Text>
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
    </View>
  );
}

const styles = StyleSheet.create({
  trackerCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 25,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  trackerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 14,
  },
  mythBanner: {
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  mythText: {
    fontSize: 12,
    color: "#1D4ED8",
    lineHeight: 18,
  },
  goalSavedBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 8,
  },
  goalSavedLabel: {
    fontSize: 11,
    color: "#2563EB",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  goalSavedVal: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1D4ED8",
  },
  goalSavedEdit: {
    fontSize: 12,
    color: "#2563EB",
    fontWeight: "700",
  },
  calcToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  calcToggleText: {
    fontSize: 13,
    color: "#2563EB",
    fontWeight: "600",
    flex: 1,
  },
  calcBox: {
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  calcLabel: {
    fontSize: 13,
    color: "#1D4ED8",
    fontWeight: "600",
    marginBottom: 8,
  },
  calcRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 6,
  },
  calcInput: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: "#1F2937",
  },
  calcBtn: {
    backgroundColor: "#2563EB",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    justifyContent: "center",
  },
  calcBtnText: {
    color: "white",
    fontWeight: "700",
    fontSize: 13,
  },
  calcHint: {
    fontSize: 11,
    color: "#93C5FD",
    fontStyle: "italic",
  },
  divider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginVertical: 12,
  },
  waterProgressRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  waterDrank: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1D4ED8",
  },
  overGoalText: {
    fontSize: 12,
    color: "#10B981",
    fontWeight: "600",
  },
  waterGoalText: {
    fontSize: 13,
    color: "#93C5FD",
    fontWeight: "600",
  },
  barBgBlue: {
    height: 8,
    backgroundColor: "#DBEAFE",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 4,
  },
  barFillBlue: {
    height: "100%",
    backgroundColor: "#3B82F6",
    borderRadius: 99,
  },
  percentText: {
    fontSize: 12,
    color: "#60A5FA",
    fontWeight: "700",
    textAlign: "right",
    marginBottom: 12,
  },
  cupsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    marginBottom: 8,
  },
  cupsHint: {
    fontSize: 11,
    color: "#93C5FD",
    textAlign: "center",
    marginBottom: 12,
  },
  quickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
  },
  quickBtn: {
    flex: 1,
    backgroundColor: "#EFF6FF",
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  quickBtnText: {
    fontSize: 12,
    color: "#2563EB",
    fontWeight: "700",
  },
});
