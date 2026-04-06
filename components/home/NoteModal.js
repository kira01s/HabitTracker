import AsyncStorage from "@react-native-async-storage/async-storage";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useLanguage } from "../../context/LanguageContext";

async function saveHabitNote(habitKey, note) {
  if (!note?.trim()) return;
  try {
    const key = `habit_notes_${habitKey}`;
    const raw = await AsyncStorage.getItem(key);
    const notes = raw ? JSON.parse(raw) : [];
    notes.unshift({
      date: new Date().toDateString(),
      note: note.trim(),
      timestamp: Date.now(),
    });
    await AsyncStorage.setItem(key, JSON.stringify(notes.slice(0, 30)));
  } catch (_) {}
}

export function NoteModal({ visible, habit, onClose }) {
  const { t } = useLanguage();
  const [text, setText] = useState("");

  const handleSave = async () => {
    if (habit) await saveHabitNote(habit.id ?? habit.name, text);
    setText("");
    onClose();
  };

  const handleSkip = () => {
    setText("");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleSkip}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <Pressable style={nm.backdrop} onPress={handleSkip} />
        <View style={nm.sheet}>
          <View style={nm.handle} />
          <View style={nm.header}>
            <Text style={nm.emoji}>{habit?.emoji || "⭐"}</Text>
            <View style={{ flex: 1 }}>
              <Text style={nm.title}>{habit?.name}</Text>
              <Text style={nm.subtitle}>{t("home_note_subtitle")}</Text>
            </View>
            <TouchableOpacity onPress={handleSkip} style={nm.closeBtn}>
              <Text style={nm.closeTxt}>✕</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={nm.input}
            placeholder={t("home_note_placeholder")}
            placeholderTextColor="#C4B5FD"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={200}
            autoFocus
          />
          <Text style={nm.charCount}>{text.length}/200</Text>

          <View style={nm.btns}>
            <TouchableOpacity style={nm.skipBtn} onPress={handleSkip}>
              <Text style={nm.skipTxt}>{t("home_skip")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[nm.saveBtn, !text.trim() && nm.saveBtnDim]}
              onPress={handleSave}
            >
              <Text style={nm.saveTxt}>
                {text.trim() ? t("home_save_note") : t("home_note_done")}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={{ height: 8 }} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const nm = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E5E7EB",
    alignSelf: "center",
    marginBottom: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },
  emoji: { fontSize: 32 },
  title: { fontSize: 16, fontWeight: "800", color: "#1C1028" },
  subtitle: { fontSize: 13, color: "#9B72CF", marginTop: 2, fontWeight: "500" },
  closeBtn: { padding: 6 },
  closeTxt: { fontSize: 16, color: "#C4B5FD", fontWeight: "700" },
  input: {
    backgroundColor: "#FAF5FF",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    padding: 14,
    fontSize: 15,
    color: "#2F3A4A",
    minHeight: 90,
    textAlignVertical: "top",
    lineHeight: 22,
  },
  charCount: {
    textAlign: "right",
    fontSize: 11,
    color: "#C4B5FD",
    marginTop: 4,
    marginBottom: 16,
    fontWeight: "600",
  },
  btns: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 8,
  },
  skipBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
  },
  skipTxt: { fontSize: 15, fontWeight: "700", color: "#6B7280" },
  saveBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: "#7C3AED",
    alignItems: "center",
  },
  saveBtnDim: { backgroundColor: "#A78BFA" },
  saveTxt: { fontSize: 15, fontWeight: "800", color: "white" },
});
