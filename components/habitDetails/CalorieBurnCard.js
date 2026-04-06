import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useLanguage } from "../../context/LanguageContext";

export function CalorieBurnCard({ habitDef, savedParams }) {
  const { t } = useLanguage();
  const burn = habitDef?.caloriesBurn;
  const [weightInput, setWeightInput] = useState("");
  const [unit, setUnit] = useState("kg");

  useEffect(() => {
    AsyncStorage.getItem("userWeightKg").then((w) => {
      if (w) {
        const saved = parseFloat(w);
        setWeightInput(String(Math.round(saved)));
        setUnit("kg");
      }
    });
  }, []);

  if (!burn) return null;
  const val = parseFloat(savedParams?.[burn.paramKey]);
  if (!val || isNaN(val)) return null;

  const rawWeight = parseFloat(weightInput.replace(",", "."));
  const weightKg = !rawWeight || isNaN(rawWeight)
    ? 70
    : unit === "lbs" ? rawWeight * 0.453592 : rawWeight;
  const hasWeight = !!rawWeight && !isNaN(rawWeight);

  const kcal = Math.round(val * burn.kcalPerUnit * (weightKg / 70));

  const saveWeight = async () => {
    if (hasWeight) {
      await AsyncStorage.setItem("userWeightKg", weightKg.toString());
    }
  };

  return (
    <View style={styles.calBurnCard}>
      <View style={styles.calBurnHeader}>
        <Text style={styles.calBurnEmoji}>🔥</Text>
        <Text style={styles.calBurnTitle}>{t("cal_burn_title")}</Text>
      </View>

      <View style={styles.calBurnWeightRow}>
        <TextInput
          style={styles.calBurnWeightInput}
          placeholder={t("cal_burn_weight")}
          placeholderTextColor="#D97706"
          keyboardType="numeric"
          value={weightInput}
          onChangeText={setWeightInput}
          onBlur={saveWeight}
          onSubmitEditing={saveWeight}
        />
        <View style={styles.calBurnUnitRow}>
          {["kg", "lbs"].map((u) => (
            <TouchableOpacity
              key={u}
              style={[styles.calBurnUnitBtn, unit === u && styles.calBurnUnitBtnActive]}
              onPress={() => setUnit(u)}
            >
              <Text style={[styles.calBurnUnitTxt, unit === u && styles.calBurnUnitTxtActive]}>
                {u}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <Text style={styles.calBurnKcal}>~{kcal.toLocaleString()} kcal</Text>
      <Text style={styles.calBurnSub}>{t("cal_burn_per_session", { val, label: burn.label })}</Text>
      <Text style={styles.calBurnNote}>
        {hasWeight
          ? t("cal_burn_note_weight", { weight: Math.round(weightKg) })
          : t("cal_burn_note_noweight")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  calBurnCard: {
    width: "100%",
    backgroundColor: "#FFF7ED",
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  calBurnHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  calBurnEmoji: { fontSize: 22 },
  calBurnTitle: { fontSize: 14, fontWeight: "700", color: "#92400E" },
  calBurnWeightRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  calBurnWeightInput: {
    flex: 1,
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#FCD34D",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 15,
    color: "#92400E",
    fontWeight: "600",
  },
  calBurnUnitRow: { flexDirection: "row", gap: 4 },
  calBurnUnitBtn: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, backgroundColor: "#FEF3C7", borderWidth: 1, borderColor: "#FCD34D" },
  calBurnUnitBtnActive: { backgroundColor: "#EA580C", borderColor: "#EA580C" },
  calBurnUnitTxt: { fontSize: 13, fontWeight: "700", color: "#B45309" },
  calBurnUnitTxtActive: { color: "white" },
  calBurnKcal: { fontSize: 36, fontWeight: "800", color: "#EA580C", marginBottom: 2 },
  calBurnSub: { fontSize: 13, color: "#B45309", marginBottom: 6 },
  calBurnNote: { fontSize: 11, color: "#D97706", fontStyle: "italic" },
});
