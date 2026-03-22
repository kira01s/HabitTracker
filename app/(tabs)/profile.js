import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "../../context/authcontext";
import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";

const TODAY = new Date().toDateString();
const LEVEL_XP = [0, 100, 250, 500, 800, 1200, 1700, 2300, 3000, 4000, 5500];

function getLevelInfo(xp) {
  let level = 1;
  for (let i = 1; i < LEVEL_XP.length; i++) {
    if (xp >= LEVEL_XP[i]) level = i + 1;
    else break;
  }
  const from     = LEVEL_XP[Math.min(level - 1, LEVEL_XP.length - 1)];
  const to       = LEVEL_XP[Math.min(level,     LEVEL_XP.length - 1)];
  const progress = to > from ? (xp - from) / (to - from) : 1;
  return { level, progress: Math.min(progress, 1), xpToNext: Math.max(to - xp, 0) };
}

export default function Profile() {
  const { logout, user } = useAuth();
  const { habits } = useHabits();
  const { t, language } = useLanguage();

  const [weight, setWeight]       = useState("");
  const [weightUnit, setWeightUnit] = useState("kg");
  const [height, setHeight]       = useState("");
  const [heightUnit, setHeightUnit] = useState("cm");
  const [age, setAge]             = useState("");
  const [gender, setGender]       = useState("female");
  const [editingHealth, setEditingHealth] = useState(false);

  const [xp, setXp]               = useState(0);
  const [userStreak, setUserStreak] = useState(0);
  const [avatarUri, setAvatarUri]   = useState(null);

  useEffect(() => {
    loadProfile();
    loadStats();
    AsyncStorage.getItem("avatarUri").then(uri => { if (uri) setAvatarUri(uri); });
  }, []);

  const loadProfile = async () => {
    const stored = await AsyncStorage.getItem("userHealthData");
    if (!stored) return;
    const data = JSON.parse(stored);
    setWeight(data.weight || "");
    setWeightUnit(data.weightUnit || "kg");
    setHeight(data.height || "");
    setHeightUnit(data.heightUnit || "cm");
    setAge(data.age || "");
    setGender(data.gender || "female");
  };

  const loadStats = async () => {
    // XP — same source as home screen
    const storedXp = await AsyncStorage.getItem("userXP").catch(() => null);
    if (storedXp) setXp(parseInt(storedXp) || 0);

    // Streak — same source as home screen
    const sr = await AsyncStorage.getItem("userStreak").catch(() => null);
    if (sr) {
      const s = JSON.parse(sr);
      const todayISO = new Date().toISOString().split("T")[0];
      const yest = new Date(); yest.setDate(yest.getDate() - 1);
      const alive = s.lastDate === todayISO || s.lastDate === yest.toISOString().split("T")[0];
      setUserStreak(alive ? s.count : 0);
    }
  };

  const saveProfile = async () => {
    await AsyncStorage.setItem("userHealthData", JSON.stringify({ weight, weightUnit, height, heightUnit, age, gender }));
    setEditingHealth(false);
  };

  // ── Stats ──────────────────────────────────────────────────
  const completedToday          = habits.filter(h => h.lastCompletedDate === TODAY).length;
  const { level, progress, xpToNext } = getLevelInfo(xp);

  // ── Avatar initials ────────────────────────────────────────
  const userName  = user?.identifier || user?.name || "User";
  const isGuest   = user?.guest;
  const initials  = isGuest
    ? "G"
    : userName.slice(0, 2).toUpperCase();

  const LANG_LABEL = language === "ro" ? "Română" : language === "ru" ? "Русский" : "English";

  // ── Pick avatar photo ───────────────────────────────────────
  const pickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(t("photo_permission"), t("photo_permission_msg"));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      const uri = result.assets[0].uri;
      setAvatarUri(uri);
      await AsyncStorage.setItem("avatarUri", uri);
    }
  };

  // ── Handlers ───────────────────────────────────────────────
  const handleLogout = () =>
    Alert.alert(t("logout"), t("logout_confirm"), [
      { text: t("cancel"), style: "cancel" },
      { text: t("logout"), style: "destructive",
        onPress: async () => { await logout(); router.replace("/language"); } },
    ]);

  const handleDeleteAccount = () =>
    Alert.alert(
      t("delete_account"),
      t("delete_account_confirm"),
      [
        { text: t("cancel"), style: "cancel" },
        { text: t("delete"), style: "destructive",
          onPress: async () => { await logout(); router.replace("/language"); } },
      ],
    );

  const handleChangePassword = () =>
    Alert.alert(
      t("change_password"),
      t("change_password_msg"),
      [{ text: t("ok") }],
    );

  return (
    <LinearGradient colors={["#EDE0FF", "#FAD4E8", "#FEF3C7"]} style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Hero ─────────────────────────────────────────── */}
        <LinearGradient
          colors={["#C084FC", "#F472B6"]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          {/* Avatar */}
          <TouchableOpacity style={styles.avatarRing} onPress={pickAvatar} activeOpacity={0.85}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatarPhoto} />
            ) : (
              <LinearGradient colors={["#fff", "#F3E8FF"]} style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </LinearGradient>
            )}
            <View style={styles.avatarEditBadge}>
              <Ionicons name="camera" size={12} color="white" />
            </View>
          </TouchableOpacity>

          <Text style={styles.heroName}>{isGuest ? t("continue_guest") : userName}</Text>
          <Text style={styles.heroSub}>{t("level_label")} {level} · {xp} XP · {xpToNext} {t("xp_to_next")}</Text>

          {/* XP bar */}
          <View style={styles.xpBarBg}>
            <View style={[styles.xpBarFill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
        </LinearGradient>

        {/* ── Stats row ────────────────────────────────────── */}
        <View style={styles.statsRow}>
          <StatBox icon="checkmark-circle" label={t("today")} value={completedToday} color="#C084FC" />
          <StatBox icon="flame"            label={t("habits_section")} value={userStreak}   color="#F472B6" />
          <StatBox icon="list"             label={t("tab_habits")} value={habits.length} color="#FBBF24" />
        </View>

        {/* ── Health Data ───────────────────────────────────── */}
        <SectionCard>
          <TouchableOpacity
            style={styles.sectionHeader}
            onPress={() => setEditingHealth(v => !v)}
            activeOpacity={0.7}
          >
            <View style={styles.sectionTitleRow}>
              <View style={[styles.sectionIcon, { backgroundColor: "#EDE9FE" }]}>
                <Ionicons name="body-outline" size={18} color="#7C3AED" />
              </View>
              <Text style={styles.sectionTitle}>{t("body_stats")}</Text>
            </View>
            <Ionicons name={editingHealth ? "chevron-up" : "chevron-down"} size={18} color="#aaa" />
          </TouchableOpacity>

          {editingHealth && (
            <View style={styles.healthForm}>
              <UnitRow
                label={t("weight_label")}
                value={weight}
                onChange={setWeight}
                unit={weightUnit}
                units={["kg", "lbs"]}
                onUnitChange={setWeightUnit}
              />
              <UnitRow
                label={t("height_label")}
                value={height}
                onChange={setHeight}
                unit={heightUnit}
                units={["cm", "in"]}
                onUnitChange={setHeightUnit}
              />
              <HealthRow label={t("age_label")} value={age} onChange={setAge} keyboardType="numeric" />

              <Text style={styles.healthLabel}>{t("gender_label")}</Text>
              <View style={styles.genderRow}>
                {["female", "male"].map(g => (
                  <TouchableOpacity
                    key={g}
                    style={[styles.genderChip, gender === g && styles.genderChipActive]}
                    onPress={() => setGender(g)}
                  >
                    <Text style={[styles.genderChipText, gender === g && styles.genderChipTextActive]}>
                      {g === "female" ? t("gender_female") : t("gender_male")}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity style={styles.saveBtn} onPress={saveProfile}>
                <Text style={styles.saveBtnText}>{t("save")}</Text>
              </TouchableOpacity>
            </View>
          )}
        </SectionCard>

        {/* ── Settings ─────────────────────────────────────── */}
        <SectionCard>
          <Text style={styles.cardTitle}>{t("settings")}</Text>

          <SettingRow
            icon="language-outline"
            iconBg="#E0F2FE"
            iconColor="#0369A1"
            label={t("language")}
            value={LANG_LABEL}
            onPress={() => router.push("/language?from=profile")}
          />
          <SettingRow
            icon="notifications-outline"
            iconBg="#FEF3C7"
            iconColor="#D97706"
            label={t("notifications")}
            value={t("coming_soon")}
            onPress={() => {}}
          />
        </SectionCard>

        {/* ── Account ──────────────────────────────────────── */}
        <SectionCard>
          <Text style={styles.cardTitle}>{t("account")}</Text>

          {!isGuest && (
            <SettingRow
              icon="lock-closed-outline"
              iconBg="#EDE9FE"
              iconColor="#7C3AED"
              label={t("change_password")}
              onPress={handleChangePassword}
            />
          )}
          <SettingRow
            icon="trash-outline"
            iconBg="#FEE2E2"
            iconColor="#DC2626"
            label={t("delete_account")}
            labelColor="#DC2626"
            onPress={handleDeleteAccount}
          />
        </SectionCard>

        {/* ── Logout ───────────────────────────────────────── */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={20} color="#DC2626" />
          <Text style={styles.logoutText}>{t("logout")}</Text>
        </TouchableOpacity>

        <View style={{ height: 20 }} />
      </ScrollView>
    </LinearGradient>
  );
}

// ── Small components ───────────────────────────────────────────

function SectionCard({ children }) {
  return <View style={styles.card}>{children}</View>;
}

function StatBox({ icon, label, value, color }) {
  return (
    <View style={styles.statBox}>
      <View style={[styles.statIcon, { backgroundColor: color + "22" }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function SettingRow({ icon, iconBg, iconColor, label, value, onPress, labelColor }) {
  return (
    <TouchableOpacity style={styles.settingRow} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.settingIconBox, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.settingLabel, labelColor && { color: labelColor }]}>{label}</Text>
        {value && <Text style={styles.settingValue}>{value}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={16} color="#ccc" />
    </TouchableOpacity>
  );
}

function HealthRow({ label, value, onChange, keyboardType }) {
  return (
    <View style={styles.healthField}>
      <Text style={styles.healthLabel}>{label}</Text>
      <TextInput
        style={styles.healthInput}
        value={value}
        onChangeText={onChange}
        keyboardType={keyboardType}
        placeholder="—"
        placeholderTextColor="#ccc"
      />
    </View>
  );
}

function UnitRow({ label, value, onChange, unit, units, onUnitChange }) {
  return (
    <View style={styles.healthField}>
      <Text style={styles.healthLabel}>{label}</Text>
      <View style={styles.unitRow}>
        <TextInput
          style={[styles.healthInput, { flex: 1 }]}
          value={value}
          onChangeText={onChange}
          keyboardType="numeric"
          placeholder="—"
          placeholderTextColor="#ccc"
        />
        <View style={styles.unitToggle}>
          {units.map(u => (
            <TouchableOpacity
              key={u}
              style={[styles.unitToggleBtn, unit === u && styles.unitToggleBtnActive]}
              onPress={() => onUnitChange(u)}
              activeOpacity={0.7}
            >
              <Text style={[styles.unitToggleTxt, unit === u && styles.unitToggleTxtActive]}>
                {u}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingBottom: 120 },

  // ── Hero ──
  hero: {
    alignItems: "center",
    paddingTop: 80,
    paddingBottom: 40,
    paddingHorizontal: 24,
    borderBottomLeftRadius: 44,
    borderBottomRightRadius: 44,
    marginBottom: 24,
  },
  avatarRing: {
    width: 108,
    height: 108,
    borderRadius: 54,
    padding: 4,
    backgroundColor: "rgba(255,255,255,0.35)",
    marginBottom: 18,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  avatar: {
    flex: 1,
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarPhoto: {
    width: "100%",
    height: "100%",
    borderRadius: 50,
  },
  avatarEditBadge: {
    position: "absolute",
    bottom: 3,
    right: 3,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#7C3AED",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2.5,
    borderColor: "white",
  },
  avatarText: {
    fontSize: 38,
    fontWeight: "800",
    color: "#7C3AED",
    letterSpacing: 1,
  },
  heroName: {
    fontSize: 26,
    fontWeight: "800",
    color: "white",
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  heroSub: {
    fontSize: 13,
    color: "rgba(255,255,255,0.82)",
    fontWeight: "500",
    marginBottom: 18,
    letterSpacing: 0.2,
  },
  xpBarBg: {
    width: "78%",
    height: 8,
    backgroundColor: "rgba(255,255,255,0.28)",
    borderRadius: 4,
    overflow: "hidden",
  },
  xpBarFill: {
    height: 8,
    backgroundColor: "white",
    borderRadius: 4,
  },

  // ── Stats ──
  statsRow: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    marginBottom: 18,
  },
  statBox: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 10,
    alignItems: "center",
    shadowColor: "#B478DC",
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  statIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "800",
    color: "#2F3A4A",
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: 11,
    color: "#aaa",
    fontWeight: "600",
    marginTop: 3,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },

  // ── Card ──
  card: {
    backgroundColor: "white",
    borderRadius: 28,
    padding: 22,
    marginHorizontal: 20,
    marginBottom: 14,
    shadowColor: "#B478DC",
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#C084FC",
    textTransform: "uppercase",
    letterSpacing: 1.2,
    marginBottom: 16,
  },

  // ── Section header (health) ──
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sectionIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#2F3A4A",
  },

  // ── Health form ──
  healthForm: {
    marginTop: 18,
  },
  healthField: {
    marginBottom: 14,
  },
  healthLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#aaa",
    marginBottom: 7,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  healthInput: {
    backgroundColor: "#F7F7F7",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#2F3A4A",
    fontWeight: "600",
  },
  unitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  unitToggle: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 3,
  },
  unitToggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  unitToggleBtnActive: {
    backgroundColor: "white",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  unitToggleTxt: {
    fontSize: 13,
    fontWeight: "600",
    color: "#9CA3AF",
  },
  unitToggleTxtActive: {
    color: "#7C3AED",
    fontWeight: "700",
  },
  genderRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 18,
  },
  genderChip: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: "#F7F7F7",
    alignItems: "center",
  },
  genderChipActive: {
    backgroundColor: "#F3E8FF",
  },
  genderChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#888",
  },
  genderChipTextActive: {
    color: "#7C3AED",
  },
  saveBtn: {
    backgroundColor: "#8B5CF6",
    borderRadius: 18,
    paddingVertical: 15,
    alignItems: "center",
    shadowColor: "#8B5CF6",
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  saveBtnText: {
    color: "white",
    fontWeight: "700",
    fontSize: 15,
    letterSpacing: 0.3,
  },

  // ── Setting row ──
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F5F5",
  },
  settingIconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: "#2F3A4A",
  },
  settingValue: {
    fontSize: 12,
    color: "#aaa",
    marginTop: 2,
    fontWeight: "500",
  },

  // ── Logout ──
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginHorizontal: 20,
    paddingVertical: 18,
    borderRadius: 22,
    backgroundColor: "white",
    borderWidth: 1.5,
    borderColor: "#FCA5A5",
    shadowColor: "#DC2626",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  logoutText: {
    color: "#DC2626",
    fontWeight: "700",
    fontSize: 16,
    letterSpacing: 0.2,
  },
});
