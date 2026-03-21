import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import Animated, { FadeInDown } from "react-native-reanimated";

import {
  Quicksand_600SemiBold,
  Quicksand_700Bold,
  useFonts,
} from "@expo-google-fonts/quicksand";

import { Ionicons } from "@expo/vector-icons";
import { habits as ALL_HABITS } from "../data/habits";
import { useHabits } from "../context/HabitContext";
import { useLanguage } from "../context/LanguageContext";

const HEALTH_HABITS_DEF = [
  { nameKey: "quiz_habit_water", icon: "water-outline", color: "#E8F7FF" },
  { nameKey: "quiz_habit_walk", icon: "walk-outline", color: "#F3E8FF" },
  { nameKey: "quiz_habit_workout", icon: "barbell-outline", color: "#FFF4E3" },
  { nameKey: "quiz_habit_stretch", icon: "body-outline", color: "#EFE8FF" },
  { nameKey: "quiz_habit_eat_healthy", icon: "nutrition-outline", color: "#FFEAEA" },
  { nameKey: "quiz_habit_quit_smoking", icon: "ban-outline", color: "#FFEAEA" },
  { nameKey: "quiz_habit_caffeine", icon: "cafe-outline", color: "#FFF4E3" },
  { nameKey: "quiz_habit_eat_regular", icon: "restaurant-outline", color: "#FFEAEA" },
  { nameKey: "quiz_habit_meditate", icon: "leaf-outline", color: "#EFE8FF" },
  { nameKey: "quiz_habit_read", icon: "book-outline", color: "#FFF9E3" },
  { nameKey: "quiz_habit_sleep", icon: "moon-outline", color: "#E8F0FF" },
  { nameKey: "quiz_habit_journal", icon: "pencil-outline", color: "#F3FFE8" },
];

export default function Quiz() {
  const [fontsLoaded] = useFonts({ Quicksand_600SemiBold, Quicksand_700Bold });
  const { importHabits } = useHabits();
  const { t, language } = useLanguage();
  const qBold = language === "ru" ? undefined : "Quicksand_700Bold";
  const qSemi = language === "ru" ? undefined : "Quicksand_600SemiBold";

  const questions = [
    {
      key: "gender",
      title: t("quiz_q1_title"),
      options: [t("quiz_q1_opt1"), t("quiz_q1_opt2"), t("quiz_q1_opt3")],
    },
    {
      key: "goal",
      title: t("quiz_q2_title"),
      options: [t("quiz_q2_opt1"), t("quiz_q2_opt2"), t("quiz_q2_opt3"), t("quiz_q2_opt4")],
    },
    {
      key: "experience",
      title: t("quiz_q3_title"),
      options: [t("quiz_q3_opt1"), t("quiz_q3_opt2"), t("quiz_q3_opt3")],
    },
    {
      key: "habitType",
      title: t("quiz_q4_title"),
      options: [t("quiz_q4_opt1"), t("quiz_q4_opt2"), t("quiz_q4_opt3")],
    },
  ];

  const healthHabits = HEALTH_HABITS_DEF.map((h) => ({
    ...h,
    name: t(h.nameKey),
  }));

  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [selectedOption, setSelectedOption] = useState(null);
  const [selectedHabits, setSelectedHabits] = useState([]);

  if (!fontsLoaded) return null;

  const selectOption = (option) => {
    setSelectedOption(option);
    setAnswers((prev) => ({ ...prev, [questions[step].key]: option }));
  };

  const nextStep = () => {
    setSelectedOption(null);
    setStep((prev) => prev + 1);
  };

  const toggleHabit = (name) => {
    if (selectedHabits.includes(name)) {
      setSelectedHabits(selectedHabits.filter((h) => h !== name));
    } else {
      setSelectedHabits([...selectedHabits, name]);
    }
  };

  const finishQuiz = async () => {
    // ✅ Salvăm obiecte complete, nu string-uri
    const habitsToSave = selectedHabits.map((name) => {
      // Căutăm în lista completă de habits pentru a lua emoji și tools
      const fullHabit = ALL_HABITS.find((h) => h.name === name);
      const goalDays = 30;

      return {
        name,
        emoji: fullHabit?.emoji || "⭐",
        tools: fullHabit?.tools || [],
        params: { days: "30" },
        goalDays,
        daysLeft: goalDays,
        streak: 0,
        lastCompletedDate: null,
      };
    });

    await Promise.all([
      importHabits(habitsToSave),
      AsyncStorage.setItem("quizAnswers", JSON.stringify(answers)),
    ]);

    router.replace("/(tabs)/home");
  };

  const progress = ((step + 1) / (questions.length + 1)) * 100;

  return (
    <LinearGradient
      colors={["#F3D6E4", "#F6D7C3", "#E8E2C8"]}
      style={styles.container}
    >
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: `${progress}%` }]} />
      </View>

      {step < questions.length ? (
        <Animated.View
          key={step}
          entering={FadeInDown.duration(400)}
          style={styles.card}
        >
          <Text style={[styles.title, { fontFamily: qBold }]}>{questions[step].title}</Text>

          {questions[step].options.map((option, i) => (
            <Animated.View key={i} entering={FadeInDown.delay(i * 120)}>
              <TouchableOpacity
                style={[
                  styles.option,
                  selectedOption === option && styles.optionSelected,
                ]}
                onPress={() => selectOption(option)}
              >
                <Text style={[styles.optionText, { fontFamily: qSemi }]}>{option}</Text>
              </TouchableOpacity>
            </Animated.View>
          ))}

          {selectedOption && (
            <TouchableOpacity style={styles.nextBtn} onPress={nextStep}>
              <Text style={[styles.nextText, { fontFamily: qBold }]}>{t("quiz_next")}</Text>
            </TouchableOpacity>
          )}
        </Animated.View>
      ) : (
        <Animated.View entering={FadeInDown.duration(500)} style={styles.card}>
          <Text style={[styles.title, { fontFamily: qBold }]}>{t("quiz_pick_habits")}</Text>

          <ScrollView
            showsVerticalScrollIndicator={false}
            style={{ maxHeight: 380 }}
          >
            {healthHabits.map((habit, i) => {
              const selected = selectedHabits.includes(habit.name);
              return (
                <Animated.View key={i} entering={FadeInDown.delay(i * 80)}>
                  <TouchableOpacity
                    style={[
                      styles.habitCard,
                      { backgroundColor: habit.color },
                      selected && styles.selected,
                    ]}
                    onPress={() => toggleHabit(habit.name)}
                  >
                    <Ionicons name={habit.icon} size={22} color="#444" />
                    <Text style={[styles.habitText, { fontFamily: qSemi }]}>{habit.name}</Text>
                    {selected && <Text style={styles.check}>✓</Text>}
                  </TouchableOpacity>
                </Animated.View>
              );
            })}
          </ScrollView>

          <TouchableOpacity style={styles.startBtn} onPress={finishQuiz}>
            <Text style={[styles.startText, { fontFamily: qBold }]}>
              {t("quiz_start_tracking")}{" "}
              {selectedHabits.length > 0 ? `(${selectedHabits.length})` : ""} →
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.replace("/(tabs)/home")}>
            <Text style={[styles.skip, { fontFamily: qSemi }]}>{t("quiz_skip")}</Text>
          </TouchableOpacity>
        </Animated.View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 25,
    justifyContent: "center",
  },

  progressBar: {
    position: "absolute",
    top: 70,
    left: 25,
    right: 25,
    height: 6,
    backgroundColor: "#ffffff55",
    borderRadius: 10,
  },

  progressFill: {
    height: 6,
    backgroundColor: "#FF7A8A",
    borderRadius: 10,
  },

  card: {
    backgroundColor: "white",
    borderRadius: 25,
    padding: 25,
  },

  title: {
    fontSize: 24,
    textAlign: "center",
    marginBottom: 20,
  },

  option: {
    backgroundColor: "#F7F7F7",
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    alignItems: "center",
  },

  optionSelected: {
    backgroundColor: "#FFEBF0",
  },

  optionText: {},

  nextBtn: {
    marginTop: 10,
    backgroundColor: "#FF7A8A",
    padding: 14,
    borderRadius: 18,
    alignItems: "center",
  },

  nextText: {
    color: "white",
  },

  habitCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    marginBottom: 10,
  },

  habitText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
  },

  check: {
    fontSize: 16,
    color: "#FF7A8A",
    fontWeight: "700",
  },

  selected: {
    borderWidth: 2,
    borderColor: "#FF7A8A",
  },

  startBtn: {
    marginTop: 14,
    backgroundColor: "#FF7A8A",
    padding: 16,
    borderRadius: 18,
    alignItems: "center",
  },

  startText: {
    color: "white",
  },

  skip: {
    textAlign: "center",
    marginTop: 12,
    color: "#888",
  },
});
