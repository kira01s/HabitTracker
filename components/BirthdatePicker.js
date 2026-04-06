import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const DAYS = ["Mo","Tu","We","Th","Fr","Sa","Su"];

export function calcAge(birthdate) {
  if (!birthdate) return null;
  const [dd, mm, yyyy] = birthdate.split("/");
  const birth = new Date(+yyyy, +mm - 1, +dd);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

export default function BirthdatePicker({ value, onChange, accentColor = "#A855F7" }) {
  const today  = new Date();
  const parsed = value
    ? (() => { const [d, m, y] = value.split("/"); return new Date(+y, +m - 1, +d); })()
    : null;

  const [show, setShow]         = useState(false);
  const [viewYear, setViewYear] = useState(parsed?.getFullYear()  ?? today.getFullYear() - 25);
  const [viewMonth, setViewMonth] = useState(parsed?.getMonth()   ?? today.getMonth());

  const firstDay    = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells = Array.from({ length: startOffset + daysInMonth }, (_, i) =>
    i < startOffset ? null : i - startOffset + 1
  );

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };

  const select = (day) => {
    if (!day) return;
    const dd = String(day).padStart(2, "0");
    const mm = String(viewMonth + 1).padStart(2, "0");
    onChange(`${dd}/${mm}/${viewYear}`);
    setShow(false);
  };

  const isSelected = (day) =>
    !!(day && parsed &&
      parsed.getDate() === day &&
      parsed.getMonth() === viewMonth &&
      parsed.getFullYear() === viewYear);

  const isFuture = (day) =>
    !!(day && new Date(viewYear, viewMonth, day) > today);

  const age = calcAge(value);

  return (
    <View>
      <TouchableOpacity
        style={[s.field, show && { borderColor: accentColor, borderWidth: 1.5 }]}
        onPress={() => setShow(v => !v)}
        activeOpacity={0.75}
      >
        <Text style={value ? s.fieldTxt : s.fieldPlaceholder}>
          {value ? `🎂  ${value}${age !== null ? `  ·  ${age} years` : ""}` : "Tap to pick birthdate"}
        </Text>
        <Text style={[s.arrow, { color: accentColor }]}>{show ? "▲" : "▼"}</Text>
      </TouchableOpacity>

      {show && (
        <View style={s.popup}>
          {/* Header */}
          <View style={s.header}>
            <TouchableOpacity onPress={() => setViewYear(y => y - 1)} style={s.navBtn}>
              <Text style={[s.navTxt, { color: accentColor }]}>«</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={prevMonth} style={s.navBtn}>
              <Text style={[s.navTxt, { color: accentColor }]}>‹</Text>
            </TouchableOpacity>
            <Text style={s.monthTxt}>{MONTHS[viewMonth]} {viewYear}</Text>
            <TouchableOpacity onPress={nextMonth} style={s.navBtn}>
              <Text style={[s.navTxt, { color: accentColor }]}>›</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setViewYear(y => y + 1)} style={s.navBtn}>
              <Text style={[s.navTxt, { color: accentColor }]}>»</Text>
            </TouchableOpacity>
          </View>

          {/* Day labels */}
          <View style={s.dayLabels}>
            {DAYS.map(d => <Text key={d} style={s.dayLbl}>{d}</Text>)}
          </View>

          {/* Grid */}
          <View style={s.grid}>
            {cells.map((day, i) => (
              <TouchableOpacity
                key={i}
                style={[
                  s.cell,
                  isSelected(day) && [s.cellSelected, { backgroundColor: accentColor }],
                  isFuture(day) && s.cellDisabled,
                ]}
                onPress={() => select(day)}
                disabled={!day || isFuture(day)}
                activeOpacity={0.75}
              >
                <Text style={[
                  s.cellTxt,
                  isSelected(day) && s.cellTxtSelected,
                  isFuture(day) && s.cellTxtDisabled,
                ]}>
                  {day ?? ""}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {value && (
            <TouchableOpacity onPress={() => { onChange(""); setShow(false); }} style={s.clearBtn}>
              <Text style={[s.clearTxt, { color: accentColor }]}>✕  Clear</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  field: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F7F8FA",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "transparent",
  },
  fieldTxt:         { fontSize: 15, color: "#1F2937", fontWeight: "600" },
  fieldPlaceholder: { fontSize: 15, color: "#C4C4C4" },
  arrow:            { fontSize: 12, fontWeight: "700" },
  popup: {
    backgroundColor: "white",
    borderRadius: 18,
    padding: 14,
    marginTop: 6,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#6D28D9",
    shadowOpacity: 0.09,
    shadowRadius: 12,
    elevation: 5,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  navBtn:   { padding: 4 },
  navTxt:   { fontSize: 20, fontWeight: "700", lineHeight: 22 },
  monthTxt: { fontSize: 14, fontWeight: "700", color: "#2F3A4A" },
  dayLabels: { flexDirection: "row", marginBottom: 4 },
  dayLbl: { flex: 1, textAlign: "center", fontSize: 11, fontWeight: "700", color: "#9CA3AF" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: {
    width: "14.28%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 50,
  },
  cellSelected:    {},
  cellDisabled:    { opacity: 0.25 },
  cellTxt:         { fontSize: 13, color: "#374151", fontWeight: "500" },
  cellTxtSelected: { color: "white", fontWeight: "700" },
  cellTxtDisabled: { color: "#9CA3AF" },
  clearBtn: {
    marginTop: 10,
    alignItems: "center",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  clearTxt: { fontSize: 13, fontWeight: "700" },
});
