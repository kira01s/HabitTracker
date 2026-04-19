import Constants from "expo-constants";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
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
import { useTheme } from "../../context/ThemeContext";
import { ACHIEVEMENTS, checkAndSaveAchievements, loadEarnedAchievements } from "../../utils/achievements";
import { cancelHabitReminder } from "../../utils/habitNotifications";
import { pushToCloud, syncHabitLogs } from "../../services/firestoreSync";
import BirthdatePicker from "../../components/BirthdatePicker";
import { useFontFamily } from "../../constants/fonts";

const TODAY = new Date().toDateString();
const PRIVACY_POLICY_URL = "https://kiras-1.github.io/HabitTracker/privacy-policy";
const APP_VERSION = Constants.expoConfig?.version ?? "1.0.0";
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
  const { logout, deleteAccount, user } = useAuth();
  const { habits, importHabits, updateHabit } = useHabits();
  const { t, language } = useLanguage();
  const { isDark, theme, toggleTheme } = useTheme();
  const { bold, semi } = useFontFamily();

  const [weight, setWeight]           = useState("");
  const [weightUnit, setWeightUnit]   = useState("kg");
  const [height, setHeight]           = useState("");
  const [heightUnit, setHeightUnit]   = useState("cm");
  const [birthdate, setBirthdate]     = useState("");
  const [gender, setGender]           = useState("female");
  const [editingHealth, setEditingHealth] = useState(false);
  const [showSettings, setShowSettings]   = useState(false);

  const [xp, setXp]               = useState(0);
  const [userStreak, setUserStreak] = useState(0);
  const [avatarUri, setAvatarUri]   = useState(null);
  const [earnedIds, setEarnedIds]   = useState([]);
  const [newBadge, setNewBadge]     = useState(null);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [notifPermission, setNotifPermission] = useState(null);
  const [syncStatus, setSyncStatus] = useState(null); // null | "syncing" | "ok" | "error"
  const [lastSync, setLastSync] = useState(null);


  useEffect(() => {
    loadProfile();
    loadStats();
    AsyncStorage.getItem("avatarUri").then(uri => { if (uri) setAvatarUri(uri); });
    loadEarnedAchievements().then(ids => setEarnedIds(ids));
  }, []);

  const loadProfile = async () => {
    const stored = await AsyncStorage.getItem("userHealthData");
    if (!stored) return;
    const data = JSON.parse(stored);
    setWeight(data.weight || "");
    setWeightUnit(data.weightUnit || "kg");
    setHeight(data.height || "");
    setHeightUnit(data.heightUnit || "cm");
    setBirthdate(data.birthdate || "");
    setGender(data.gender || "female");
  };

  const loadStats = async () => {
    const storedXp = await AsyncStorage.getItem("userXP").catch(() => null);
    const parsedXp = storedXp ? parseInt(storedXp) || 0 : 0;
    if (storedXp) setXp(parsedXp);

    const sr = await AsyncStorage.getItem("userStreak").catch(() => null);
    let streak = 0;
    if (sr) {
      const s = JSON.parse(sr);
      const todayISO = new Date().toISOString().split("T")[0];
      const yest = new Date(); yest.setDate(yest.getDate() - 1);
      const alive = s.lastDate === todayISO || s.lastDate === yest.toISOString().split("T")[0];
      streak = alive ? s.count : 0;
      setUserStreak(streak);
    }

    // Check achievements with fresh data
    const { earned, newlyEarned } = await checkAndSaveAchievements({
      habits,
      xp: parsedXp,
      userStreak: streak,
    });
    setEarnedIds(earned);
    if (newlyEarned.length > 0) {
      setNewBadge(newlyEarned[newlyEarned.length - 1]);
      setTimeout(() => setNewBadge(null), 3500);
    }
  };

  const saveProfile = async () => {
    const serialized = JSON.stringify({ weight, weightUnit, height, heightUnit, birthdate, gender });
    await AsyncStorage.setItem("userHealthData", serialized);
    setEditingHealth(false);
  };

  // ── Stats ──────────────────────────────────────────────────
  const completedToday          = habits.filter(h => h.lastCompletedDate === TODAY).length;
  const { level, progress, xpToNext } = getLevelInfo(xp);

  // ── Avatar initials ────────────────────────────────────────
  const isGuest  = user?.guest;
  const userName = isGuest ? t("continue_guest") : user?.displayName || user?.email?.split("@")[0] || "User";
  const initials = isGuest ? "G" : userName.slice(0, 2).toUpperCase();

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

  const handleDeleteAccount = () => {
    Alert.alert(t("delete_account"), t("delete_account_confirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: async () => {
          await deleteAccount();
          router.replace("/language");
        },
      },
    ]);
  };

  const handleNotifications = async () => {
    const { status } = await Notifications.getPermissionsAsync().catch(() => ({ status: "unknown" }));
    setNotifPermission(status);
    setShowNotifModal(true);
  };

  const handleCancelReminder = async (habit) => {
    await cancelHabitReminder(habit.id ?? habit.name);
    await updateHabit(habit.id ?? habit.name, {
      params: { ...habit.params, reminder: undefined },
    });
  };

  const handleSync = async () => {
    if (!user?.uid || user.uid === "guest") {
      Alert.alert(t("sync_guest_title"), t("sync_guest_msg"));
      return;
    }
    setSyncStatus("syncing");
    try {
      const keys = ["selectedHabits", "calendarLog", "dailyMoods", "userXP", "userHealthData"];
      for (const k of keys) {
        const v = await AsyncStorage.getItem(k).catch(() => null);
        if (v !== null) await pushToCloud(user.uid, k, v);
      }
      await syncHabitLogs(user.uid);
      const now = new Date().toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });
      setLastSync(now);
      setSyncStatus("ok");
      setTimeout(() => setSyncStatus(null), 3000);
    } catch {
      setSyncStatus("error");
      setTimeout(() => setSyncStatus(null), 3000);
    }
  };

  const handlePrivacyPolicy = () => Linking.openURL(PRIVACY_POLICY_URL);

  const handleExportCSV = async () => {
    try {
      const rows = [["Habit", "Streak", "Last Completed", "Completed Dates"]];
      for (const h of habits) {
        const key = `habit_log_${h.id ?? h.name}`;
        const raw = await AsyncStorage.getItem(key).catch(() => null);
        const logDates = raw ? JSON.parse(raw).join(" | ") : "";
        rows.push([
          `"${h.name ?? ""}"`,
          h.streak ?? 0,
          h.lastCompletedDate ?? "",
          `"${logDates}"`,
        ]);
      }
      const csv = rows.map(r => r.join(",")).join("\n");
      const path = FileSystem.documentDirectory + "habits_export.csv";
      await FileSystem.writeAsStringAsync(path, csv);
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(path, { mimeType: "text/csv", dialogTitle: "Export Habits" });
      } else {
        Alert.alert("Exported", `File saved to:\n${path}`);
      }
    } catch (e) {
      Alert.alert("Export failed", e.message);
    }
  };

  const handleExportJSON = async () => {
    try {
      // Collect all habit logs
      const logs = {};
      for (const h of habits) {
        const key = `habit_log_${h.id ?? h.name}`;
        const raw = await AsyncStorage.getItem(key).catch(() => null);
        if (raw) logs[h.id ?? h.name] = JSON.parse(raw);
      }
      // Collect other relevant keys
      const extraKeys = ["calendarLog", "dailyMoods", "userXP", "userHealthData"];
      const extras = {};
      for (const k of extraKeys) {
        const raw = await AsyncStorage.getItem(k).catch(() => null);
        if (raw) extras[k] = JSON.parse(raw);
      }
      const backup = {
        version: 1,
        exportedAt: new Date().toISOString(),
        habits,
        logs,
        ...extras,
      };
      const json = JSON.stringify(backup, null, 2);
      const path = FileSystem.documentDirectory + "habittracker_backup.json";
      await FileSystem.writeAsStringAsync(path, json);
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(path, { mimeType: "application/json", dialogTitle: t("export_json_title") });
      } else {
        Alert.alert(t("export_json_title"), `${t("export_done")}\n${path}`);
      }
    } catch (e) {
      Alert.alert(t("error"), e.message);
    }
  };

  const handleImportJSON = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/json",
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const uri = result.assets?.[0]?.uri;
      if (!uri) return;
      const raw = await FileSystem.readAsStringAsync(uri);
      let backup;
      try {
        backup = JSON.parse(raw);
      } catch {
        Alert.alert(t("error"), t("import_invalid_file"));
        return;
      }
      if (!backup.habits || !Array.isArray(backup.habits)) {
        Alert.alert(t("error"), t("import_invalid_file"));
        return;
      }
      Alert.alert(
        t("import_json_title"),
        t("import_confirm", { n: backup.habits.length }),
        [
          { text: t("cancel"), style: "cancel" },
          {
            text: t("import_replace"),
            style: "destructive",
            onPress: async () => {
              await importHabits(backup.habits);
              // Restore logs
              if (backup.logs) {
                for (const [key, val] of Object.entries(backup.logs)) {
                  await AsyncStorage.setItem(`habit_log_${key}`, JSON.stringify(val));
                }
              }
              // Restore extras
              const extraKeys = ["calendarLog", "dailyMoods", "userXP", "userHealthData"];
              for (const k of extraKeys) {
                if (backup[k] !== undefined) {
                  await AsyncStorage.setItem(k, JSON.stringify(backup[k]));
                }
              }
              Alert.alert("", t("import_done", { n: backup.habits.length }));
            },
          },
        ]
      );
    } catch (e) {
      Alert.alert(t("error"), e.message);
    }
  };

  const bgColors = isDark
    ? [theme.bg, theme.bg2, theme.bg3]
    : ["#E9D5FF", "#FBCFE8", "#FEF3C7"];

  return (
    <>
    <LinearGradient colors={bgColors} style={styles.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Hero ─────────────────────────────────────────── */}
        <LinearGradient
          colors={["#7C3AED", "#6D28D9"]}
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

          <Text style={[styles.heroName, { fontFamily: bold }]}>{userName}</Text>
          <Text style={[styles.heroSub, { fontFamily: semi }]}>{t("level_label")} {level} · {xp} XP · {xpToNext} {t("xp_to_next")}</Text>

          {/* XP bar */}
          <View style={styles.xpBarBg}>
            <View style={[styles.xpBarFill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
        </LinearGradient>

        {/* ── Stats row ────────────────────────────────────── */}
        <View style={styles.statsRow}>
          <StatBox icon="checkmark-circle" label="Done Today"    value={completedToday} color="#7C3AED" theme={theme} fontBold={bold} fontSemi={semi} />
          <StatBox icon="flame"            label="Day Streak"    value={userStreak}     color="#10B981" theme={theme} fontBold={bold} fontSemi={semi} />
          <StatBox icon="list"             label={t("tab_habits")} value={habits.length} color="#D97706" theme={theme} fontBold={bold} fontSemi={semi} />
        </View>

        {/* ── New badge toast ──────────────────────────────── */}
        {newBadge && (
          <View style={styles.newBadgeToast}>
            <Text style={styles.newBadgeEmoji}>{newBadge.emoji}</Text>
            <View>
              <Text style={styles.newBadgeTitle}>Achievement unlocked!</Text>
              <Text style={styles.newBadgeName}>{newBadge.name}</Text>
            </View>
          </View>
        )}

        {/* ── Achievements ─────────────────────────────────── */}
        <SectionCard theme={theme}>
          <View style={styles.achieveHeader}>
            <Text style={[styles.cardTitle, { fontFamily: bold }]}>🏅 {t("achievements_title")}</Text>
            <Text style={styles.achieveSubtitle}>
              {earnedIds.length}/{ACHIEVEMENTS.length}
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.badgesRow}
          >
            {ACHIEVEMENTS.map((a) => {
              // perfect_day is re-evaluated live so it reflects today's state
              const earned = a.id === "perfect_day"
                ? a.check({ habits, xp, userStreak })
                : earnedIds.includes(a.id);
              return (
                <TouchableOpacity
                  key={a.id}
                  style={[
                    styles.badgeChip,
                    earned
                      ? { backgroundColor: a.color + "18", borderColor: a.color + "55" }
                      : { backgroundColor: "#F3F4F6", borderColor: "#E5E7EB" },
                  ]}
                  activeOpacity={0.75}
                  onPress={() => {
                    if (!earned) {
                      Alert.alert(
                        `🔒 ${t(a.nameKey)}`,
                        t(a.descKey),
                        [{ text: "OK" }]
                      );
                    }
                  }}
                >
                  <Text style={[styles.badgeChipEmoji, !earned && { opacity: 0.35 }]}>
                    {earned ? a.emoji : "🔒"}
                  </Text>
                  <Text style={[styles.badgeChipName, !earned && { color: "#9CA3AF" }]}
                    numberOfLines={1}>
                    {t(a.nameKey)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </SectionCard>

        {/* ── Health Data ───────────────────────────────────── */}
        <SectionCard theme={theme}>
          <TouchableOpacity
            style={styles.sectionHeader}
            onPress={() => setEditingHealth(v => !v)}
            activeOpacity={0.7}
          >
            <View style={styles.sectionTitleRow}>
              <View style={[styles.sectionIcon, { backgroundColor: "#EDE9FE" }]}>
                <Ionicons name="body-outline" size={18} color="#7C3AED" />
              </View>
              <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: bold }]}>{t("body_stats")}</Text>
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
                theme={theme}
              />
              <UnitRow
                label={t("height_label")}
                value={height}
                onChange={setHeight}
                unit={heightUnit}
                units={["cm", "in"]}
                onUnitChange={setHeightUnit}
                theme={theme}
              />
              <View style={styles.healthField}>
                <Text style={[styles.healthLabel, { color: theme.textMuted }]}>{t("age_label")}</Text>
                <BirthdatePicker value={birthdate} onChange={setBirthdate} accentColor="#8B5CF6" />
              </View>

              <Text style={[styles.healthLabel, { color: theme.textMuted }]}>{t("gender_label")}</Text>
              <View style={styles.genderRow}>
                {["female", "male"].map(g => (
                  <TouchableOpacity
                    key={g}
                    style={[
                      styles.genderChip,
                      { backgroundColor: theme.inputBg },
                      gender === g && { backgroundColor: isDark ? "#2D1F4A" : "#F3E8FF" },
                    ]}
                    onPress={() => setGender(g)}
                  >
                    <Text style={[
                      styles.genderChipText,
                      { color: theme.textSub },
                      gender === g && { color: theme.accent },
                    ]}>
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
        <SectionCard theme={theme}>
          <TouchableOpacity
            style={styles.sectionHeader}
            onPress={() => setShowSettings(v => !v)}
            activeOpacity={0.7}
          >
            <View style={styles.sectionTitleRow}>
              <View style={[styles.sectionIcon, { backgroundColor: isDark ? "#2D1F4A" : "#EDE9FE" }]}>
                <Ionicons name="settings-outline" size={18} color={theme.accent} />
              </View>
              <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: bold }]}>{t("settings")}</Text>
            </View>
            <Ionicons name={showSettings ? "chevron-up" : "chevron-down"} size={18} color={theme.textMuted} />
          </TouchableOpacity>

          {showSettings && (
            <>
              <SettingRow
                icon="language-outline"
                iconBg="#E0F2FE"
                iconColor="#0369A1"
                label={t("language")}
                value={LANG_LABEL}
                onPress={() => router.push("/language?from=profile")}
                theme={theme}
              />
              <SettingRow
                icon="moon-outline"
                iconBg="#EDE9FE"
                iconColor="#7C3AED"
                label={t("dark_mode")}
                value={isDark ? t("toggle_on") : t("toggle_off")}
                onPress={toggleTheme}
                theme={theme}
              />
              <SettingRow
                icon="notifications-outline"
                iconBg="#FEF3C7"
                iconColor="#D97706"
                label={t("notifications")}
                onPress={handleNotifications}
                theme={theme}
              />
              <SettingRow
                icon="download-outline"
                iconBg="#F0FDF4"
                iconColor="#16A34A"
                label={t("export_csv")}
                value="CSV"
                onPress={handleExportCSV}
                theme={theme}
              />
              <SettingRow
                icon="cloud-download-outline"
                iconBg="#EFF6FF"
                iconColor="#2563EB"
                label={t("export_json")}
                value="JSON"
                onPress={handleExportJSON}
                theme={theme}
              />
              <SettingRow
                icon="cloud-upload-outline"
                iconBg="#FFF7ED"
                iconColor="#EA580C"
                label={t("import_json")}
                onPress={handleImportJSON}
                theme={theme}
              />
              <SettingRow
                icon={syncStatus === "syncing" ? "sync-outline" : syncStatus === "ok" ? "checkmark-circle-outline" : syncStatus === "error" ? "alert-circle-outline" : "cloud-outline"}
                iconBg={syncStatus === "ok" ? "#F0FDF4" : syncStatus === "error" ? "#FFF1F2" : "#EDE9FE"}
                iconColor={syncStatus === "ok" ? "#16A34A" : syncStatus === "error" ? "#DC2626" : "#7C3AED"}
                label={syncStatus === "syncing" ? t("sync_in_progress") : t("sync_now")}
                value={lastSync ? `${t("sync_last")} ${lastSync}` : undefined}
                onPress={handleSync}
                theme={theme}
              />
              <SettingRow
                icon="shield-checkmark-outline"
                iconBg="#ECFDF5"
                iconColor="#059669"
                label="Privacy Policy"
                onPress={handlePrivacyPolicy}
                theme={theme}
              />
              <SettingRow
                icon="information-circle-outline"
                iconBg={isDark ? "#1E1535" : "#F3F4F6"}
                iconColor="#6B7280"
                label="Version"
                value={APP_VERSION}
                onPress={() => {}}
                showChevron={false}
                theme={theme}
              />
            </>
          )}
        </SectionCard>

        {/* ── Account ──────────────────────────────────────── */}
        <SectionCard theme={theme}>
          <Text style={[styles.cardTitle, { color: theme.accent }]}>{t("account")}</Text>

          {isGuest ? (
            <SettingRow
              icon="person-add-outline"
              iconBg="#EDE9FE"
              iconColor="#7C3AED"
              label="Create Account"
              onPress={() => router.replace("/auth")}
              theme={theme}
            />
          ) : (
            <SettingRow
              icon="trash-outline"
              iconBg="#FEE2E2"
              iconColor="#DC2626"
              label={t("delete_account")}
              labelColor="#DC2626"
              onPress={handleDeleteAccount}
              theme={theme}
            />
          )}
        </SectionCard>

        {/* ── Statistics ───────────────────────────────────── */}
        <TouchableOpacity
          style={[styles.logoutBtn, { backgroundColor: theme.card, borderColor: isDark ? "#3B1F6E" : "#DDD6FE" }]}
          onPress={() => router.push("/stats")}
          activeOpacity={0.8}
        >
          <Ionicons name="bar-chart-outline" size={20} color="#7C3AED" />
          <Text style={[styles.logoutText, { color: "#7C3AED" }]}>{t("stats_view")}</Text>
        </TouchableOpacity>

        {/* ── Logout ───────────────────────────────────────── */}
        <TouchableOpacity
          style={[styles.logoutBtn, { backgroundColor: theme.card, borderColor: isDark ? "#4B1D1D" : "#FCA5A5" }]}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Ionicons name="log-out-outline" size={20} color="#DC2626" />
          <Text style={styles.logoutText}>{t("logout")}</Text>
        </TouchableOpacity>

        <View style={{ height: 20 }} />
      </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>

    {/* ── Notifications Modal ─────────────────────────── */}
    <Modal
      visible={showNotifModal}
      animationType="slide"
      transparent
      onRequestClose={() => setShowNotifModal(false)}
    >
      <View style={styles.notifOverlay}>
        <View style={[styles.notifSheet, { backgroundColor: theme.card }]}>
          <View style={styles.notifHeader}>
            <Text style={[styles.notifTitle, { color: theme.text }]}>{t("notifications")}</Text>
            <TouchableOpacity onPress={() => setShowNotifModal(false)} style={styles.notifClose}>
              <Ionicons name="close" size={22} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          {notifPermission !== "granted" && (
            <View style={styles.notifPermBanner}>
              <Ionicons name="warning-outline" size={16} color="#D97706" />
              <Text style={styles.notifPermText}>{t("notif_permission_denied")}</Text>
              <TouchableOpacity onPress={() => Linking.openSettings()}>
                <Text style={styles.notifPermLink}>{t("notif_open_settings")}</Text>
              </TouchableOpacity>
            </View>
          )}

          {(() => {
            const habitsWithReminders = habits.filter(h => h.params?.reminder);
            if (habitsWithReminders.length === 0) {
              return (
                <View style={styles.notifEmpty}>
                  <Text style={styles.notifEmptyEmoji}>🔕</Text>
                  <Text style={[styles.notifEmptyText, { color: theme.textMuted }]}>
                    {t("notif_none_configured")}
                  </Text>
                  <Text style={[styles.notifEmptyHint, { color: theme.textMuted }]}>
                    {t("notif_configure_hint")}
                  </Text>
                </View>
              );
            }
            return (
              <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
                {habitsWithReminders.map(h => {
                  const r = h.params.reminder;
                  const hh = String(r.hour ?? 8).padStart(2, "0");
                  const mm = String(r.minute ?? 0).padStart(2, "0");
                  return (
                    <View key={h.id ?? h.name} style={[styles.notifRow, { borderBottomColor: isDark ? "#2D1F4A" : "#F3F0FF" }]}>
                      <Text style={styles.notifRowEmoji}>{h.emoji}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.notifRowName, { color: theme.text }]} numberOfLines={1}>
                          {h.nameKey ? t(h.nameKey) : h.name}
                        </Text>
                        <Text style={[styles.notifRowTime, { color: theme.textMuted }]}>
                          {`🕐 ${hh}:${mm}`}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleCancelReminder(h)}
                        style={styles.notifCancel}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </ScrollView>
            );
          })()}

          <TouchableOpacity
            style={styles.notifOsBtn}
            onPress={() => Linking.openSettings()}
            activeOpacity={0.8}
          >
            <Ionicons name="settings-outline" size={16} color="#7C3AED" />
            <Text style={styles.notifOsBtnText}>{t("notif_open_settings")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
</>
  );
}

// ── Small components ───────────────────────────────────────────

function SectionCard({ children, theme }) {
  return (
    <View style={[
      styles.card,
      { backgroundColor: theme?.card ?? "white", shadowColor: theme?.cardShadow ?? "#B478DC" },
    ]}>
      {children}
    </View>
  );
}

function StatBox({ icon, label, value, color, theme, fontBold, fontSemi }) {
  return (
    <View style={[styles.statBox, { backgroundColor: theme?.card ?? "white", shadowColor: theme?.cardShadow ?? "#B478DC" }]}>
      <View style={[styles.statIcon, { backgroundColor: color + "22" }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.statValue, { color: theme?.text ?? "#2F3A4A", fontFamily: fontBold }]}>{value}</Text>
      <Text style={[styles.statLabel, { fontFamily: fontSemi }]}>{label}</Text>
    </View>
  );
}

function SettingRow({ icon, iconBg, iconColor, label, value, onPress, labelColor, showChevron = true, theme }) {
  return (
    <TouchableOpacity
      style={[styles.settingRow, { borderBottomColor: theme?.border ?? "#F5F5F5" }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.settingIconBox, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.settingLabel, { color: labelColor ?? theme?.text ?? "#2F3A4A" }]}>{label}</Text>
        {value && <Text style={[styles.settingValue, { color: theme?.textMuted ?? "#aaa" }]}>{value}</Text>}
      </View>
      {showChevron && <Ionicons name="chevron-forward" size={16} color={theme?.textMuted ?? "#ccc"} />}
    </TouchableOpacity>
  );
}

function UnitRow({ label, value, onChange, unit, units, onUnitChange, theme }) {
  return (
    <View style={styles.healthField}>
      <Text style={[styles.healthLabel, { color: theme?.textMuted ?? "#aaa" }]}>{label}</Text>
      <View style={styles.unitRow}>
        <TextInput
          style={[styles.healthInput, { flex: 1, backgroundColor: theme?.inputBg ?? "#F7F7F7", color: theme?.text ?? "#2F3A4A" }]}
          value={value}
          onChangeText={onChange}
          keyboardType="numeric"
          placeholder="—"
          placeholderTextColor={theme?.textMuted ?? "#ccc"}
        />
        <View style={[styles.unitToggle, { backgroundColor: theme?.inputBg ?? "#F3F4F6" }]}>
          {units.map(u => (
            <TouchableOpacity
              key={u}
              style={[
                styles.unitToggleBtn,
                unit === u && [styles.unitToggleBtnActive, { backgroundColor: theme?.card ?? "white" }],
              ]}
              onPress={() => onUnitChange(u)}
              activeOpacity={0.7}
            >
              <Text style={[styles.unitToggleTxt, unit === u && [styles.unitToggleTxtActive, { color: theme?.accent ?? "#7C3AED" }]]}>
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
    shadowColor: "#6D28D9",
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
  heroNameRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  heroName: {
    fontSize: 26,
    fontWeight: "800",
    color: "white",
    letterSpacing: -0.3,
  },
  nickEditRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    gap: 6,
  },
  nickInput: {
    borderBottomWidth: 1.5,
    borderBottomColor: "rgba(255,255,255,0.7)",
    color: "white",
    fontSize: 20,
    fontWeight: "700",
    minWidth: 120,
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  nickSaveBtn: {
    backgroundColor: "rgba(255,255,255,0.25)",
    borderRadius: 20,
    padding: 6,
  },
  nickCancelBtn: {
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 20,
    padding: 6,
  },
  nickError: {
    color: "#ffe0e0",
    fontSize: 12,
    marginBottom: 4,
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
    color: "#7C3AED",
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
    shadowColor: "#6D28D9",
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
  toggleTrack: {
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#E5E7EB",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  toggleTrackOn: { backgroundColor: "#7C3AED" },
  toggleThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "white",
    shadowColor: "#6D28D9",
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  toggleThumbOn: { alignSelf: "flex-end" },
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
  // ── Achievements ───────────────────────────────────────────
  newBadgeToast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#1F2937",
    borderRadius: 16,
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 14,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  newBadgeEmoji: { fontSize: 30 },
  newBadgeTitle: { fontSize: 11, color: "#A78BFA", fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  newBadgeName: { fontSize: 16, color: "white", fontWeight: "800", marginTop: 1 },
  achieveHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  achieveSubtitle: {
    fontSize: 13,
    color: "#9CA3AF",
    fontWeight: "700",
  },
  badgesRow: {
    gap: 8,
    paddingRight: 4,
  },
  badgeChip: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    width: 80,
    gap: 6,
  },
  badgeChipEmoji: { fontSize: 26 },
  badgeChipName: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "center",
  },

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
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  modalCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 20,
    padding: 24,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#DC2626",
    textAlign: "center",
    marginBottom: 8,
  },
  modalMsg: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginBottom: 18,
  },
  modalInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f7f7f7",
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 10,
  },
  modalInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
    color: "#222",
  },
  modalError: {
    color: "#DC2626",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 8,
  },
  modalDeleteBtn: {
    backgroundColor: "#DC2626",
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 4,
  },
  modalDeleteText: {
    color: "white",
    fontWeight: "700",
    fontSize: 15,
  },
  modalCancel: {
    textAlign: "center",
    color: "#888",
    fontSize: 14,
  },
  // ── Notifications Modal
  notifOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  notifSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 36,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 12,
  },
  notifHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  notifTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  notifClose: {
    padding: 4,
  },
  notifPermBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFBEB",
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    flexWrap: "wrap",
  },
  notifPermText: {
    fontSize: 12,
    color: "#92400E",
    flex: 1,
  },
  notifPermLink: {
    fontSize: 12,
    color: "#7C3AED",
    fontWeight: "700",
  },
  notifEmpty: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 6,
  },
  notifEmptyEmoji: { fontSize: 36 },
  notifEmptyText: { fontSize: 14, fontWeight: "600", textAlign: "center" },
  notifEmptyHint: { fontSize: 12, textAlign: "center", opacity: 0.7 },
  notifRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  notifRowEmoji: { fontSize: 24 },
  notifRowName: { fontSize: 14, fontWeight: "600" },
  notifRowTime: { fontSize: 12, marginTop: 2 },
  notifCancel: { padding: 4 },
  notifOsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    backgroundColor: "#F5F3FF",
  },
  notifOsBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#7C3AED",
  },
});
