import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useLanguage } from "../../context/LanguageContext";

export function NotesHistory({ habit }) {
  const { t } = useLanguage();
  const [notes, setNotes] = useState([]);

  useFocusEffect(
    useCallback(() => {
      const load = async () => {
        try {
          const key = `habit_notes_${habit.id ?? habit.name}`;
          const raw = await AsyncStorage.getItem(key);
          setNotes(raw ? JSON.parse(raw) : []);
        } catch (_) {}
      };
      load();
    }, [habit.id, habit.name]),
  );

  if (notes.length === 0) return null;

  return (
    <View style={notesStyle.card}>
      <Text style={notesStyle.title}>{t("journal_title")}</Text>
      {notes.slice(0, 7).map((entry, i) => (
        <View key={i} style={[notesStyle.entry, i < notes.length - 1 && notesStyle.entryBorder]}>
          <Text style={notesStyle.date}>{entry.date}</Text>
          <Text style={notesStyle.note}>{entry.note}</Text>
        </View>
      ))}
      {notes.length > 7 && (
        <Text style={notesStyle.more}>{t("more_entries", { n: notes.length - 7 })}</Text>
      )}
    </View>
  );
}

const notesStyle = StyleSheet.create({
  card: {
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
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 14,
  },
  entry: {
    paddingVertical: 12,
  },
  entryBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  date: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: "700",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  note: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 20,
  },
  more: {
    fontSize: 12,
    color: "#A78BFA",
    fontWeight: "700",
    marginTop: 8,
    textAlign: "center",
  },
});
