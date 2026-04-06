import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function BinaryTracker({ habit }) {
  const [done, setDone] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{habit?.name}</Text>

      <TouchableOpacity
        style={[styles.button, done && styles.buttonDone]}
        onPress={() => setDone(!done)}
      >
        <Text style={styles.buttonText}>
          {done ? "Completed ✅" : "Mark as done"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    alignItems: "center",
  },

  title: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
  },

  button: {
    backgroundColor: "#7C3AED",
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 16,
  },

  buttonDone: {
    backgroundColor: "#34D399",
  },

  buttonText: {
    color: "white",
    fontWeight: "700",
  },
});
