import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function CounterTracker({ habit }) {
  const [count, setCount] = useState(0);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{habit?.name}</Text>

      <Text style={styles.value}>{count}</Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() => setCount(count + 1)}
      >
        <Text style={styles.buttonText}>Tap</Text>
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
    marginBottom: 10,
  },

  value: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 12,
  },

  button: {
    backgroundColor: "#FF7A8A",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 16,
  },

  buttonText: {
    color: "white",
    fontWeight: "700",
  },
});
