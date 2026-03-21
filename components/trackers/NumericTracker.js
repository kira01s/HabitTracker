import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

export default function NumericTracker({ habit }) {
  const [value, setValue] = useState("");

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{habit?.name}</Text>

      <TextInput
        style={styles.input}
        keyboardType="numeric"
        value={value}
        onChangeText={setValue}
        placeholder="Enter value"
      />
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

  input: {
    width: "100%",
    backgroundColor: "#F0F0F0",
    padding: 12,
    borderRadius: 12,
    fontSize: 16,
    textAlign: "center",
  },
});
