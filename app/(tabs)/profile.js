import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "../../context/authcontext";
import { useLanguage } from "../../context/LanguageContext";

export default function Profile() {
  const { logout } = useAuth();
  const { t, language } = useLanguage();

  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("female");

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    const stored = await AsyncStorage.getItem("userHealthData");
    if (!stored) return;
    const data = JSON.parse(stored);
    setWeight(data.weight || "");
    setHeight(data.height || "");
    setAge(data.age || "");
    setGender(data.gender || "female");
  };

  const saveProfile = async () => {
    await AsyncStorage.setItem(
      "userHealthData",
      JSON.stringify({ weight, height, age, gender }),
    );
  };

  const handleLogout = () => {
    Alert.alert(t("logout"), t("logout_confirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("logout"),
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/language");
        },
      },
    ]);
  };

  const handleChangeLanguage = () => {
    router.push("/language?from=profile");
  };

  return (
    <LinearGradient
      colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>👤 {t("profile")}</Text>

        <View style={styles.card}>
          <Text style={styles.label}>Weight (kg)</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={weight}
            onChangeText={setWeight}
          />

          <Text style={styles.label}>Height (cm)</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={height}
            onChangeText={setHeight}
          />

          <Text style={styles.label}>Age</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={age}
            onChangeText={setAge}
          />

          <Text style={styles.label}>Gender</Text>
          <View style={styles.row}>
            <TouchableOpacity
              style={[styles.option, gender === "female" && styles.selected]}
              onPress={() => setGender("female")}
            >
              <Text>Female</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.option, gender === "male" && styles.selected]}
              onPress={() => setGender("male")}
            >
              <Text>Male</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.button} onPress={saveProfile}>
            <Text style={styles.buttonText}>{t("save")}</Text>
          </TouchableOpacity>
        </View>

        {/* Settings */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t("settings")}</Text>

          <TouchableOpacity
            style={styles.settingRow}
            onPress={handleChangeLanguage}
          >
            <Text style={styles.settingIcon}>🌍</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>{t("language")}</Text>
              <Text style={styles.settingValue}>
                {language === "ro"
                  ? "Română"
                  : language === "ru"
                    ? "Русский"
                    : "English"}
              </Text>
            </View>
            <Text style={styles.settingArrow}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>🚪 {t("logout")}</Text>
        </TouchableOpacity>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    alignItems: "center",
    paddingTop: 80,
    paddingBottom: 120,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 25,
  },
  card: {
    width: "85%",
    backgroundColor: "white",
    padding: 22,
    borderRadius: 25,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#2F3A4A",
    marginBottom: 14,
  },
  label: {
    fontSize: 16,
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#F3F4F6",
    padding: 14,
    borderRadius: 15,
    marginBottom: 16,
  },
  row: {
    flexDirection: "row",
    marginBottom: 20,
  },
  option: {
    backgroundColor: "#F3F4F6",
    padding: 12,
    borderRadius: 12,
    marginRight: 10,
  },
  selected: {
    backgroundColor: "#FBCFE8",
  },
  button: {
    backgroundColor: "#8B5CF6",
    padding: 14,
    borderRadius: 20,
    alignItems: "center",
  },
  buttonText: {
    color: "white",
    fontWeight: "600",
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  settingIcon: {
    fontSize: 22,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: "#2F3A4A",
  },
  settingValue: {
    fontSize: 13,
    color: "#9B72CF",
    marginTop: 2,
  },
  settingArrow: {
    fontSize: 20,
    color: "#ccc",
  },
  logoutBtn: {
    width: "85%",
    backgroundColor: "white",
    padding: 16,
    borderRadius: 20,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#FCA5A5",
  },
  logoutText: {
    color: "#DC2626",
    fontWeight: "700",
    fontSize: 16,
  },
});
