import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useHabits } from "../context/HabitContext";
import { useLanguage } from "../context/LanguageContext";

export default function Journal() {
  const { habits } = useHabits();
  const { t, language } = useLanguage();
  const [entries, setEntries] = useState([]); // { date, note, habitName, habitEmoji }

  useFocusEffect(
    useCallback(() => {
      const load = async () => {
        try {
          const all = [];
          for (const h of habits) {
            const key = `habit_notes_${h.id ?? h.name}`;
            const raw = await AsyncStorage.getItem(key);
            if (!raw) continue;
            const notes = JSON.parse(raw);
            for (const n of notes) {
              all.push({
                date: n.date,
                note: n.note,
                habitName: h.name,
                habitEmoji: h.emoji ?? "📝",
              });
            }
          }
          // Sort newest first
          all.sort((a, b) => new Date(b.date) - new Date(a.date));
          setEntries(all);
        } catch (_) {}
      };
      load();
    }, [habits]),
  );

  // Group by date
  const grouped = entries.reduce((acc, e) => {
    const d = e.date;
    if (!acc[d]) acc[d] = [];
    acc[d].push(e);
    return acc;
  }, {});

  const dates = Object.keys(grouped);

  return (
    <LinearGradient colors={["#EDE0FF", "#FAD4E8", "#FEF3C7"]} style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.7}>
          <Ionicons name="chevron-back" size={22} color="#7C3AED" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("journal_title")}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {dates.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>📓</Text>
            <Text style={styles.emptyTitle}>{t("journal_empty_title")}</Text>
            <Text style={styles.emptySub}>{t("journal_empty_sub")}</Text>
          </View>
        ) : (
          dates.map(date => (
            <View key={date} style={styles.dayGroup}>
              <Text style={styles.dateLabel}>{formatDate(date, t, language)}</Text>
              {grouped[date].map((e, i) => (
                <View key={i} style={styles.entryCard}>
                  <View style={styles.entryLeft}>
                    <View style={styles.emojiBox}>
                      <Text style={styles.emoji}>{e.habitEmoji}</Text>
                    </View>
                    <View style={styles.entryMeta}>
                      <Text style={styles.habitName}>{e.habitName}</Text>
                      <Text style={styles.noteText}>{e.note}</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          ))
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </LinearGradient>
  );
}

function formatDate(dateStr, t, language) {
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  const today = new Date().toDateString();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === today) return t("today");
  if (d.toDateString() === yesterday.toDateString()) return t("yesterday");
  return d.toLocaleDateString(language, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#6D28D9",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#2F3A4A",
    letterSpacing: -0.3,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },

  // Empty state
  empty: {
    alignItems: "center",
    marginTop: 80,
    gap: 12,
  },
  emptyIcon: { fontSize: 60 },
  emptyTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#374151",
  },
  emptySub: {
    fontSize: 14,
    color: "#9CA3AF",
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 20,
  },

  // Day group
  dayGroup: { marginBottom: 24 },
  dateLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#7C3AED",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 10,
  },

  // Entry card
  entryCard: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 16,
    marginBottom: 8,
    shadowColor: "#B478DC",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  entryLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  emojiBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#F3E8FF",
    alignItems: "center",
    justifyContent: "center",
  },
  emoji: { fontSize: 22 },
  entryMeta: { flex: 1 },
  habitName: {
    fontSize: 12,
    fontWeight: "700",
    color: "#A78BFA",
    textTransform: "uppercase",
    letterSpacing: 0.3,
    marginBottom: 5,
  },
  noteText: {
    fontSize: 15,
    color: "#374151",
    lineHeight: 22,
  },
});
