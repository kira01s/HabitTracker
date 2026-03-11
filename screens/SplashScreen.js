import { useEffect } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

export default function SplashScreen({ navigation }) {
  useEffect(() => {
    const t = setTimeout(() => {
      navigation.replace("Motivation");
    }, 2500);
    return () => clearTimeout(t);
  }, []);

  return (
    <View style={styles.container}>
      <Image
        source={require("../assets/logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />

      <Text style={styles.title}>HabitTracker</Text>

      <Text style={styles.subtitle}>
        Great things grow{"\n"}from small daily habits
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F4F3F7",
  },
  logo: {
    width: 130,
    height: 130,
    marginBottom: 20,
  },
  title: {
    fontSize: 40,
    fontWeight: "700",
    color: "#2D2D2D",
  },
  subtitle: {
    marginTop: 10,
    fontSize: 18,
    color: "#7A7A7A",
    textAlign: "center",
  },
});
