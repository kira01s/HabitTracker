import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
import { habits as ALL_HABITS } from "../../data/habits";
import { useFontFamily } from "../../constants/fonts";

const CATEGORIES = [
  "All",
  "Health",
  "Fitness",
  "Sleep",
  "Mental",
  "Learning",
  "Productivity",
  "Lifestyle",
  "Finance",
  "Break habits",
];

const CATEGORY_KEYS = {
  All: "cat_all",
  Health: "cat_health",
  Fitness: "cat_fitness",
  Sleep: "cat_sleep",
  Mental: "cat_mental",
  Learning: "cat_learning",
  Productivity: "cat_productivity",
  Lifestyle: "cat_lifestyle",
  Finance: "cat_finance",
  "Break habits": "cat_break",
};

// Mapare tool key → cheie traducere
const TOOL_LABEL_KEYS = {
  waterCalculator: "tool_water_calc",
  waterTracking: "tool_water_tracker",
  calorieCalculator: "tool_calorie_calc",
  cycleTracker: "tool_cycle_tracker",
  sleepTracker: "tool_sleep_tracker",
  quitTracker: "tool_quit_tracker",
};

export default function Habits() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const { habits: activeHabits } = useHabits();
  const { t } = useLanguage();
  const { isDark, theme } = useTheme();
  const { bold, semi } = useFontFamily();

  const filtered = ALL_HABITS.filter((h) => {
    const translatedName = h.nameKey ? t(h.nameKey) : h.name;
    const matchSearch =
      translatedName.toLowerCase().includes(search.toLowerCase()) ||
      h.name.toLowerCase().includes(search.toLowerCase());
    const matchCategory = category === "All" || h.category === category;
    return matchSearch && matchCategory;
  });

  const isAdded = (habitName) => activeHabits.some((h) => h.name === habitName);

  const goToSetup = (habit) => {
    if (isAdded(habit.name)) return; // nu poți adăuga de două ori
    router.push({
      pathname: "/habitSetup",
      params: {
        habit: habit.name,
        emoji: habit.emoji,
        tools: JSON.stringify(habit.tools),
      },
    });
  };

  return (
    <LinearGradient
      colors={
        isDark
          ? [theme.bg, theme.bg2, theme.bg3]
          : ["#E9D5FF", "#FBCFE8", "#FEF3C7"]
      }
      style={styles.container}
    >
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={[styles.backText, { fontFamily: semi }]}>← {t("back")}</Text>
        </TouchableOpacity>

        <View style={styles.headerRow}>
          <View style={{ flex: 1, marginRight: 12 }}>
            <Text style={[styles.subtitle, { fontFamily: semi }]}>{t("lets_grow")}</Text>
            <Text
              style={[styles.title, { color: theme.text, fontFamily: bold }]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {t("build_habits")}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => router.push("/createHabit")}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={28} color="white" />
          </TouchableOpacity>
        </View>
      </View>

      {/* SEARCH */}
      <View style={styles.searchRow}>
        <View style={[styles.searchBar, { backgroundColor: theme.card }]}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={[styles.searchInput, { color: theme.text }]}
            placeholder={t("search_habit")}
            placeholderTextColor={theme.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Text style={[styles.clearBtn, { color: theme.textMuted }]}>
                ✕
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* CATEGORIES */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoryScroll}
        contentContainerStyle={styles.categoryContent}
      >
        {CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[
              styles.catChip,
              category === cat
                ? styles.catChipActive
                : [
                    styles.catChipInactive,
                    { backgroundColor: theme.card, borderColor: theme.border },
                  ],
            ]}
            onPress={() => setCategory(cat)}
          >
            <Text
              style={[
                styles.catText,
                { color: theme.textSub },
                category === cat && styles.catTextActive,
              ]}
            >
              {t(CATEGORY_KEYS[cat])}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* COUNT */}
      <Text style={[styles.countText, { color: theme.textMuted }]}>
        {filtered.length}{" "}
        {filtered.length !== 1 ? t("habit_plural") : t("habit_singular")}
        {category !== "All"
          ? ` ${t("in_category")} ${t(CATEGORY_KEYS[category])}`
          : ""}
      </Text>

      {/* LIST */}
      <ScrollView
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      >
        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyEmoji}>🔍</Text>
            <Text style={[styles.emptyText, { color: theme.text }]}>
              {t("no_habits_found")}
            </Text>
            <Text style={[styles.emptySubText, { color: theme.textMuted }]}>
              {t("try_search")}
            </Text>
            <TouchableOpacity
              style={styles.createBtn}
              onPress={() => router.push("/createHabit")}
            >
              <Text style={[styles.createBtnText, { fontFamily: bold }]}>{t("create_custom")}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filtered.map((habit, i) => {
            const added = isAdded(habit.name);
            const linkedTools = (habit.tools || []).filter(
              (tool) => TOOL_LABEL_KEYS[tool],
            );

            return (
              <TouchableOpacity
                key={i}
                style={[
                  styles.card,
                  { backgroundColor: theme.card },
                  added && {
                    backgroundColor: isDark ? "#1A1535" : "#FAFAFA",
                    opacity: 0.7,
                  },
                ]}
                activeOpacity={added ? 1 : 0.8}
                onPress={() => goToSetup(habit)}
              >
                {/* Emoji */}
                <View
                  style={[
                    styles.cardEmojiBox,
                    { backgroundColor: isDark ? "#23243A" : "#F7F0FF" },
                    added && {
                      backgroundColor: isDark ? "#1A2A1E" : "#F0FDF4",
                    },
                  ]}
                >
                  <Text style={styles.cardEmoji}>{habit.emoji}</Text>
                </View>

                {/* Info */}
                <View style={styles.cardInfo}>
                  <Text
                    style={[
                      styles.cardName,
                      { color: theme.text, fontFamily: bold },
                      added && { color: theme.textMuted },
                    ]}
                  >
                    {habit.nameKey ? t(habit.nameKey) : habit.name}
                  </Text>
                  <Text
                    style={[styles.cardCategory, { color: theme.textMuted }]}
                  >
                    {t(CATEGORY_KEYS[habit.category] || habit.category)}
                  </Text>

                  {/* Tool badges */}
                  {linkedTools.length > 0 && (
                    <View style={styles.toolBadgeRow}>
                      {linkedTools.map((tool) => (
                        <View
                          key={tool}
                          style={[
                            styles.toolBadge,
                            { backgroundColor: isDark ? "#2D1F4A" : "#EDE9FE" },
                          ]}
                        >
                          <Text style={styles.toolBadgeText}>
                            🔗 {t(TOOL_LABEL_KEYS[tool])}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                {/* Right side */}
                {added ? (
                  <View style={styles.addedBadge}>
                    <Text style={styles.addedBadgeText}>
                      {t("added_badge")}
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.cardArrowBox,
                      { backgroundColor: theme.inputBg },
                    ]}
                  >
                    <Text
                      style={[styles.cardArrow, { color: theme.textMuted }]}
                    >
                      ›
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })
        )}
        <View style={{ height: 20 }} />

        {/* ── Archived challenges section ── */}
        {(() => {
          const archived = activeHabits.filter(h => h.status === "archived");
          if (archived.length === 0) return null;
          return (
            <>
              <Text style={[styles.archiveTitle, { color: theme.textMuted, fontFamily: bold }]}>
                🗂 {t("archived_section")}
              </Text>
              {archived.map((habit, i) => {
                const displayName = habit.nameKey ? t(habit.nameKey) : habit.name;
                return (
                  <View key={i} style={[styles.archiveCard, { backgroundColor: theme.card }]}>
                    <Text style={styles.archiveEmoji}>{habit.emoji || "📦"}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.archiveName, { color: theme.text }]}>{displayName}</Text>
                      {habit.goalDays ? (
                        <Text style={[styles.archiveSub, { color: theme.textMuted }]}>
                          {habit.goalDays}d challenge
                        </Text>
                      ) : null}
                    </View>
                    <Text style={[styles.archiveBadge, { color: theme.textMuted }]}>✓</Text>
                  </View>
                );
              })}
            </>
          );
        })()}

        <View style={{ height: 100 }} />
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 60,
  },
  header: {
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  backBtn: {
    marginBottom: 10,
  },
  backText: {
    fontSize: 15,
    color: "#7C3AED",
    fontWeight: "600",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  subtitle: {
    fontSize: 13,
    color: "#7C3AED",
    fontWeight: "600",
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1F2937",
    letterSpacing: -0.5,
  },
  addBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#7C3AED",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#7C3AED",
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  searchRow: {
    paddingHorizontal: 24,
    marginBottom: 14,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  searchIcon: {
    fontSize: 15,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: "#333",
  },
  clearBtn: {
    fontSize: 14,
    color: "#bbb",
    paddingHorizontal: 4,
  },
  categoryScroll: {
    flexGrow: 0,
    height: 66,
    marginBottom: 10,
  },
  categoryContent: {
    paddingHorizontal: 24,
    gap: 8,
    alignItems: "center",
    flexGrow: 1,
  },
  catChip: {
    backgroundColor: "white",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  catChipInactive: {
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
  },
  catChipActive: {
    backgroundColor: "#7C3AED",
  },
  catText: {
    fontSize: 13,
    lineHeight: 18,
    color: "#555",
    fontWeight: "700",
  },
  catTextActive: {
    color: "white",
    fontWeight: "700",
  },
  countText: {
    fontSize: 13,
    color: "#999",
    fontWeight: "500",
    paddingHorizontal: 24,
    marginTop: 8,
    marginBottom: 10,
  },
  list: {
    paddingHorizontal: 24,
  },

  // Card normal
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
    backgroundColor: "white",
    shadowColor: "#6D28D9",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  // Card când e deja adăugat — mai estompat
  cardAdded: {
    backgroundColor: "#FAFAFA",
    shadowOpacity: 0.02,
  },

  cardEmojiBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#F7F0FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  cardEmojiBoxAdded: {
    backgroundColor: "#F0FDF4",
  },
  cardEmoji: {
    fontSize: 24,
  },
  cardInfo: {
    flex: 1,
  },
  cardName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1F2937",
  },
  cardNameAdded: {
    color: "#9CA3AF",
  },
  cardCategory: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 2,
    fontWeight: "500",
  },

  // Tool badges sub nume
  toolBadgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 7,
  },
  toolBadge: {
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  toolBadgeText: {
    fontSize: 10,
    color: "#6D28D9",
    fontWeight: "600",
  },

  // Badge "✓ Added"
  addedBadge: {
    backgroundColor: "#D1FAE5",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  addedBadgeText: {
    fontSize: 12,
    color: "#059669",
    fontWeight: "700",
  },

  cardArrowBox: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  cardArrow: {
    fontSize: 18,
    color: "#9CA3AF",
    fontWeight: "400",
  },

  emptyBox: {
    alignItems: "center",
    marginTop: 60,
  },
  emptyEmoji: {
    fontSize: 40,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#444",
    marginBottom: 6,
  },
  emptySubText: {
    fontSize: 14,
    color: "#999",
    marginBottom: 24,
    textAlign: "center",
  },
  createBtn: {
    backgroundColor: "#7C3AED",
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 22,
  },
  createBtnText: {
    color: "white",
    fontWeight: "700",
    fontSize: 15,
  },

  archiveTitle: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.5,
    paddingHorizontal: 4,
    marginBottom: 10,
    marginTop: 4,
    color: "#9CA3AF",
  },
  archiveCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
    opacity: 0.7,
  },
  archiveEmoji: {
    fontSize: 22,
    marginRight: 12,
  },
  archiveName: {
    fontSize: 14,
    fontWeight: "600",
  },
  archiveSub: {
    fontSize: 12,
    marginTop: 2,
  },
  archiveBadge: {
    fontSize: 16,
    fontWeight: "700",
    color: "#9CA3AF",
  },
});
