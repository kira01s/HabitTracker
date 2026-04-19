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
import Svg, { Defs, ClipPath, Rect, Path } from "react-native-svg";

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
// 3D Water Cup with wave animation
// ─────────────────────────────────────────────────────────────
const CUP_W = 38;
const CUP_H = 52;

function buildWavePath(fillRatio, waveOffset) {
  const w = CUP_W;
  const h = CUP_H;
  const waterY = h - fillRatio * h;
  const amp = 2.8;
  const period = w;
  const shift = waveOffset * period;

  let d = `M ${-shift} ${waterY}`;
  for (let x = -shift; x < w + period * 2; x += period) {
    d += ` Q ${x + period * 0.25} ${waterY - amp} ${x + period * 0.5} ${waterY}`;
    d += ` Q ${x + period * 0.75} ${waterY + amp} ${x + period} ${waterY}`;
  }
  d += ` L ${w + period} ${h} L ${-shift} ${h} Z`;
  return d;
}

function WaterCup({ filled, onPress, index, waveOffset }) {
  const pressScale = useRef(new Animated.Value(1)).current;
  const [fillRatio, setFillRatio] = useState(filled ? 1 : 0);
  const targetRef = useRef(filled ? 1 : 0);

  useEffect(() => {
    targetRef.current = filled ? 1 : 0;
  }, [filled]);

  // Ease fill ratio toward target
  useEffect(() => {
    const id = setInterval(() => {
      setFillRatio(prev => {
        const diff = targetRef.current - prev;
        if (Math.abs(diff) < 0.005) return targetRef.current;
        return prev + diff * 0.18;
      });
    }, 30);
    return () => clearInterval(id);
  }, []);

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(pressScale, { toValue: 0.82, duration: 80, useNativeDriver: true }),
      Animated.spring(pressScale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    onPress(index);
  };

  const wavePath = fillRatio > 0.02 ? buildWavePath(fillRatio, waveOffset) : null;
  const borderColor = filled ? "#38BDF8" : "#BFDBFE";

  return (
    <Animated.View style={{ transform: [{ scale: pressScale }] }}>
      <TouchableOpacity onPress={handlePress} activeOpacity={0.85} style={cs.wrapper}>
        <View style={cs.row}>
          {/* Cup body */}
          <View style={[cs.cup, { borderColor }]}>
            {/* SVG water wave */}
            {wavePath && (
              <Svg width={CUP_W} height={CUP_H} style={StyleSheet.absoluteFill}>
                <Defs>
                  <ClipPath id={`clip${index}`}>
                    <Rect x={0} y={0} width={CUP_W} height={CUP_H} rx={7} ry={7} />
                  </ClipPath>
                </Defs>
                {/* Deep water layer */}
                <Rect
                  x={0} y={CUP_H - fillRatio * CUP_H + 4}
                  width={CUP_W} height={CUP_H}
                  fill="#38BDF8" opacity={0.35}
                  clipPath={`url(#clip${index})`}
                />
                {/* Wave surface */}
                <Path
                  d={wavePath}
                  fill="#38BDF8"
                  opacity={0.75}
                  clipPath={`url(#clip${index})`}
                />
              </Svg>
            )}

            {/* Glass highlights (left reflection) */}
            <View style={cs.highlightL} />
            <View style={cs.highlightR} />
          </View>

          {/* Handle */}
          <View style={cs.handleCol}>
            <View style={[cs.handle, { borderColor }]} />
          </View>
        </View>

        <Text style={[cs.label, filled && cs.labelFilled]}>{CUP_ML}ml</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const cs = StyleSheet.create({
  wrapper: { alignItems: "center", margin: 4 },
  row: { flexDirection: "row", alignItems: "center" },
  cup: {
    width: CUP_W,
    height: CUP_H,
    borderRadius: 7,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    backgroundColor: "#EFF6FF",
    borderWidth: 2,
    overflow: "hidden",
  },
  // Left shine strip
  highlightL: {
    position: "absolute",
    left: 4,
    top: 4,
    bottom: 10,
    width: 4,
    borderRadius: 4,
    backgroundColor: "white",
    opacity: 0.55,
  },
  // Right subtle dark edge
  highlightR: {
    position: "absolute",
    right: 3,
    top: 8,
    bottom: 8,
    width: 3,
    borderRadius: 3,
    backgroundColor: "#93C5FD",
    opacity: 0.25,
  },
  handleCol: {
    justifyContent: "center",
    height: CUP_H,
    marginLeft: -2,
    paddingTop: 14,
    paddingBottom: 14,
  },
  handle: {
    width: 11,
    height: 22,
    borderTopRightRadius: 9,
    borderBottomRightRadius: 9,
    borderWidth: 2.5,
    borderLeftWidth: 0,
  },
  label: { fontSize: 9, color: "#93C5FD", marginTop: 5, fontWeight: "700" },
  labelFilled: { color: "#0EA5E9" },
});

// ─────────────────────────────────────────────────────────────
// Embedded Water Tracker
// ─────────────────────────────────────────────────────────────
export function WaterTracker({ habit }) {
  const { addWaterCup, setWaterMl } = useHabits();
  const { t } = useLanguage();
  const [waveOffset, setWaveOffset] = useState(0);
  const [goal, setGoal] = useState(2000);
  const [goalSaved, setGoalSaved] = useState(false); // true = came from calculator
  const [drank, setDrank] = useState(0);
  const [weight, setWeight] = useState("");
  const [showCalc, setShowCalc] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadData();
      // Wave animation — single interval shared by all cups
      const interval = setInterval(() => {
        setWaveOffset(prev => (prev + 0.022) % 1);
      }, 48);
      return () => clearInterval(interval);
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
    const newDrank = cupIndex < currentFilled ? cupIndex * CUP_ML : (cupIndex + 1) * CUP_ML;
    setDrank(newDrank);
    await saveWater(newDrank);
    const diff = newDrank - drank;
    if (diff > 0) {
      await addWaterCup(habit.id ?? habit.name, diff);
    } else if (diff < 0) {
      await setWaterMl(habit.id ?? habit.name, newDrank);
    }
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
            waveOffset={waveOffset}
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
