import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useLanguage } from "../../context/LanguageContext";

const ITEM_H = 68;

function ReorderRow({ habit, position, onMove, isLast }) {
  const startPageY = useRef(0);
  // Always keep latest onMove in a ref so the PanResponder (created once) never goes stale
  const onMoveRef = useRef(onMove);
  useEffect(() => { onMoveRef.current = onMove; }, [onMove]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        startPageY.current = e.nativeEvent.pageY;
      },
      onPanResponderMove: (e) => {
        const dy = e.nativeEvent.pageY - startPageY.current;
        const steps = Math.round(dy / ITEM_H);
        if (steps === 0) return;
        onMoveRef.current(steps);
        startPageY.current = e.nativeEvent.pageY;
      },
      onPanResponderRelease: () => {},
    }),
  ).current;

  return (
    <View style={[ro.row, isLast && { borderBottomWidth: 0 }]}>
      <View style={ro.positionBadge}>
        <Text style={ro.positionNum}>{position}</Text>
      </View>
      <Text style={ro.rowEmoji}>{habit.emoji}</Text>
      <Text style={ro.rowName} numberOfLines={1}>{habit.name}</Text>
      <View {...pan.panHandlers} style={ro.handle}>
        <Ionicons name="reorder-three-outline" size={26} color="#C4B5FD" />
      </View>
    </View>
  );
}

export function ReorderModal({ habits, visible, onClose, onSave }) {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (visible) setItems([...habits]);
  }, [visible, habits]);

  const handleMove = (fromIdx, steps) => {
    setItems((prev) => {
      const arr = [...prev];
      const toIdx = Math.max(0, Math.min(arr.length - 1, fromIdx + steps));
      if (toIdx === fromIdx) return prev;
      const [moved] = arr.splice(fromIdx, 1);
      arr.splice(toIdx, 0, moved);
      return arr;
    });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={ro.overlay}>
        <TouchableOpacity style={ro.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={ro.sheet}>
          <View style={ro.pill} />

          {/* Header */}
          <View style={ro.header}>
            <TouchableOpacity onPress={onClose} style={ro.cancelBtn}>
              <Text style={ro.cancelTxt}>{t("cancel")}</Text>
            </TouchableOpacity>
            <View style={ro.headerCenter}>
              <Text style={ro.title}>{t("home_reorder_title")}</Text>
              <Text style={ro.subtitle}>{t("home_reorder_subtitle")}</Text>
            </View>
            <TouchableOpacity onPress={() => onSave(items)} style={ro.saveBtn}>
              <Text style={ro.saveTxt}>{t("save")}</Text>
            </TouchableOpacity>
          </View>

          {/* List */}
          <View style={ro.list}>
            {items.map((habit, idx) => (
              <ReorderRow
                key={habit.name}
                habit={habit}
                position={idx + 1}
                isLast={idx === items.length - 1}
                onMove={(steps) => handleMove(idx, steps)}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const ro = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  sheet: {
    backgroundColor: "white",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "75%",
    paddingBottom: 40,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 12,
  },
  pill: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: "#E5E7EB",
    alignSelf: "center",
    marginTop: 12, marginBottom: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  headerCenter: { alignItems: "center", flex: 1, paddingHorizontal: 8 },
  title: { fontSize: 15, fontWeight: "700", color: "#1F2937" },
  subtitle: { fontSize: 11, color: "#9CA3AF", fontWeight: "500", marginTop: 2, textAlign: "center" },
  cancelBtn: { paddingVertical: 4, minWidth: 54 },
  cancelTxt: { fontSize: 14, color: "#9CA3AF", fontWeight: "500" },
  saveBtn: {
    backgroundColor: "#7C3AED",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
    minWidth: 54,
    alignItems: "center",
  },
  saveTxt: { fontSize: 14, fontWeight: "700", color: "white" },
  list: {
    paddingHorizontal: 20,
    paddingTop: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    height: ITEM_H,
    borderBottomWidth: 1,
    borderBottomColor: "#F9FAFB",
    gap: 12,
  },
  positionBadge: {
    width: 26, height: 26,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  positionNum: { fontSize: 12, fontWeight: "700", color: "#6B7280" },
  rowEmoji: { fontSize: 22 },
  rowName: { flex: 1, fontSize: 15, fontWeight: "600", color: "#1F2937" },
  handle: {
    width: 44, height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
