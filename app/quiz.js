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
import {
  Nunito_600SemiBold,
  Nunito_700Bold,
} from "@expo-google-fonts/nunito";

import { Ionicons } from "@expo/vector-icons";
import { habits as ALL_HABITS } from "../data/habits";
import { useHabits } from "../context/HabitContext";
import { useLanguage } from "../context/LanguageContext";

const HEALTH_HABITS_DEF = [
  { nameKey: "quiz_habit_water",       habitName: "Drink water",         icon: "water-outline",      color: "#E8F7FF", type: "good" },
  { nameKey: "quiz_habit_walk",        habitName: "Walk",                icon: "walk-outline",       color: "#F3E8FF", type: "good" },
  { nameKey: "quiz_habit_workout",     habitName: "Home workout",        icon: "barbell-outline",    color: "#FFF4E3", type: "good" },
  { nameKey: "quiz_habit_stretch",     habitName: "Stretch",             icon: "body-outline",       color: "#EFE8FF", type: "good" },
  { nameKey: "quiz_habit_eat_healthy", habitName: "Eat healthy",         icon: "nutrition-outline",  color: "#FFEAEA", type: "good" },
  { nameKey: "quiz_habit_quit_smoking",habitName: "Quit smoking",        icon: "ban-outline",        color: "#FFEAEA", type: "bad"  },
  { nameKey: "quiz_habit_caffeine",    habitName: "Reduce caffeine",     icon: "cafe-outline",       color: "#FFF4E3", type: "bad"  },
  { nameKey: "quiz_habit_eat_regular", habitName: "Eat healthy",         icon: "restaurant-outline", color: "#FFEAEA", type: "good" },
  { nameKey: "quiz_habit_meditate",    habitName: "Meditate",            icon: "leaf-outline",       color: "#EFE8FF", type: "good" },
  { nameKey: "quiz_habit_read",        habitName: "Read books",          icon: "book-outline",       color: "#FFF9E3", type: "good" },
  { nameKey: "quiz_habit_sleep",       habitName: "Sleep better",        icon: "moon-outline",       color: "#E8F0FF", type: "good" },
  { nameKey: "quiz_habit_journal",     habitName: "Journal",             icon: "pencil-outline",     color: "#F3FFE8", type: "good" },
];

export default function Quiz() {
  const [fontsLoaded] = useFonts({ Quicksand_600SemiBold, Quicksand_700Bold, Nunito_600SemiBold, Nunito_700Bold });
  useHabits();
  const { t, language } = useLanguage();
  const isRu = language === "ru";
  const qBold = isRu ? "Nunito_700Bold" : "Quicksand_700Bold";
  const qSemi = isRu ? "Nunito_600SemiBold" : "Quicksand_600SemiBold";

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

  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [selectedOption, setSelectedOption] = useState(null);
  const [selectedOptions, setSelectedOptions] = useState([]); // multi-select
  const [selectedHabits, setSelectedHabits] = useState([]);

  const habitTypeAnswer = answers.habitType;
  const breakBadOnly  = habitTypeAnswer === t("quiz_q4_opt2"); // "Break bad habits"
  const buildGoodOnly = habitTypeAnswer === t("quiz_q4_opt1"); // "Build good habits"

  const healthHabits = HEALTH_HABITS_DEF
    .filter((h) => {
      if (breakBadOnly)  return h.type === "bad";
      if (buildGoodOnly) return h.type === "good";
      return true; // "Both" or not answered yet
    })
    .map((h) => ({ ...h, name: t(h.nameKey) }));

  // step 1 = q2 ("What would you like to focus on?") este multi-select
  const MULTI_SELECT_STEP = 1;
  const isMultiSelect = step === MULTI_SELECT_STEP;

  if (!fontsLoaded) return null;

  const selectOption = (option) => {
    setSelectedOption(option);
    setAnswers((prev) => ({ ...prev, [questions[step].key]: option }));
  };

  const toggleMultiOption = (option) => {
    const exclusiveOpt = t("quiz_q2_opt4"); // "A bit of everything"
    setSelectedOptions((prev) => {
      if (option === exclusiveOpt) {
        // exclusiv — dacă e deja singurul selectat, deselectează; altfel selectează doar el
        return prev.length === 1 && prev[0] === exclusiveOpt ? [] : [exclusiveOpt];
      }
      // dacă "a bit of everything" era selectat, scoate-l
      const without = prev.filter((o) => o !== exclusiveOpt);
      if (without.includes(option)) {
        return without.filter((o) => o !== option);
      }
      return [...without, option];
    });
  };

  const nextStep = () => {
    if (isMultiSelect) {
      setAnswers((prev) => ({ ...prev, [questions[step].key]: selectedOptions }));
      setSelectedOptions([]);
    } else {
      setSelectedOption(null);
    }
    setStep((prev) => prev + 1);
  };

  const canGoNext = isMultiSelect ? selectedOptions.length > 0 : !!selectedOption;

  // Store nameKey (language-independent) instead of translated name
  const toggleHabit = (nameKey) => {
    if (selectedHabits.includes(nameKey)) {
      setSelectedHabits(selectedHabits.filter((h) => h !== nameKey));
    } else {
      setSelectedHabits([...selectedHabits, nameKey]);
    }
  };

  const finishQuiz = async () => {
    await AsyncStorage.setItem("quizAnswers", JSON.stringify(answers));

    if (selectedHabits.length === 0) {
      router.replace("/(tabs)/home");
      return;
    }

    const habitObjects = selectedHabits.map((nameKey) => {
      const def       = HEALTH_HABITS_DEF.find((h) => h.nameKey === nameKey);
      const fullHabit = def ? ALL_HABITS.find((h) => h.name === def.habitName) : null;
      return {
        name:  fullHabit?.name  || t(nameKey),
        emoji: fullHabit?.emoji || "⭐",
        tools: fullHabit?.tools || [],
      };
    });

    const [first, ...rest] = habitObjects;
    router.replace({
      pathname: "/habitSetup",
      params: {
        habit:      first.name,
        emoji:      first.emoji,
        tools:      JSON.stringify(first.tools),
        habitQueue: JSON.stringify(rest),
      },
    });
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

          {questions[step].options.map((option, i) => {
            const isSelected = isMultiSelect
              ? selectedOptions.includes(option)
              : selectedOption === option;
            return (
              <Animated.View key={i} entering={FadeInDown.delay(i * 120)}>
                <TouchableOpacity
                  style={[
                    styles.option,
                    isSelected && styles.optionSelected,
                    isMultiSelect && styles.optionRow,
                  ]}
                  onPress={() =>
                    isMultiSelect ? toggleMultiOption(option) : selectOption(option)
                  }
                >
                  <Text style={[styles.optionText, { fontFamily: qSemi }, isMultiSelect && { flex: 1 }]}>
                    {option}
                  </Text>
                  {isMultiSelect && isSelected && (
                    <Text style={styles.optionCheck}>✓</Text>
                  )}
                </TouchableOpacity>
              </Animated.View>
            );
          })}

          {canGoNext && (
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
              const selected = selectedHabits.includes(habit.nameKey);
              return (
                <Animated.View key={i} entering={FadeInDown.delay(i * 80)}>
                  <TouchableOpacity
                    style={[
                      styles.habitCard,
                      { backgroundColor: habit.color },
                      selected && styles.selected,
                    ]}
                    onPress={() => toggleHabit(habit.nameKey)}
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
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  optionSelected: {
    backgroundColor: "#FFEBF0",
  },

  optionText: {},
  optionCheck: {
    fontSize: 16,
    color: "#FF7A8A",
    fontWeight: "700",
    marginLeft: 8,
  },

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
