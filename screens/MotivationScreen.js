import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

export default function MotivationScreen() {
  return (
    <LinearGradient
      colors={["#f5d9ff", "#ffe4e4", "#fff1cc"]}
      style={styles.container}
    >
      <Text style={styles.title}>Get Motivated!</Text>

      <Animated.View
        entering={FadeInDown.delay(200)}
        style={[styles.bubble, { backgroundColor: "#F3B9FF" }]}
      >
        <Text style={styles.text}>Small steps can lead to big changes!</Text>
      </Animated.View>

      <Animated.View
        entering={FadeInDown.delay(400)}
        style={[styles.bubble, { backgroundColor: "#FFD6A3" }]}
      >
        <Text style={styles.text}>You've got this!</Text>
      </Animated.View>

      <Animated.View
        entering={FadeInDown.delay(600)}
        style={[styles.bubble, { backgroundColor: "#C9D5FF" }]}
      >
        <Text style={styles.text}>Keep going! Progress, not perfection.</Text>
      </Animated.View>

      <TouchableOpacity style={styles.button}>
        <Text style={styles.buttonText}>Next</Text>
      </TouchableOpacity>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },

  title: {
    fontSize: 34,
    fontWeight: "700",
    marginBottom: 35,
    color: "#333",
  },

  bubble: {
    padding: 18,
    borderRadius: 25,
    marginBottom: 15,
    maxWidth: "85%",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },

  text: {
    fontSize: 16,
    textAlign: "center",
    color: "#333",
  },

  button: {
    marginTop: 25,
    backgroundColor: "#FF7FA2",
    paddingVertical: 16,
    paddingHorizontal: 70,
    borderRadius: 40,
  },

  buttonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "600",
  },
});
