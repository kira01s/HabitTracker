import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function Recommended() {
  const habits = [
    { id: 1, name: "Drink water", icon: "💧" },
    { id: 2, name: "Walk more", icon: "🚶" },
    { id: 3, name: "Gym workout", icon: "🏋️" },
    { id: 4, name: "Self care", icon: "🧘" },
  ];

  const [selected, setSelected] = useState([]);

  const toggleHabit = (habit) => {
    if (selected.includes(habit)) {
      setSelected(selected.filter((h) => h !== habit));
    } else {
      setSelected([...selected, habit]);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🌱 Recommended habits</Text>

      <Text style={styles.subtitle}>
        Choose the habits you want to start with
      </Text>

      {habits.map((habit) => (
        <TouchableOpacity
          key={habit.id}
          style={[
            styles.card,
            selected.includes(habit.name) && styles.selectedCard,
          ]}
          onPress={() => toggleHabit(habit.name)}
        >
          <Text style={styles.text}>
            {habit.icon} {habit.name}
          </Text>
        </TouchableOpacity>
      ))}

      <TouchableOpacity style={styles.button}>
        <Text style={styles.buttonText}>Start</Text>
      </TouchableOpacity>

      <Text style={styles.skip}>Skip</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F1F6",
    padding: 25,
    justifyContent: "center",
  },

  title: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 10,
  },

  subtitle: {
    textAlign: "center",
    marginBottom: 25,
    color: "#555",
  },

  card: {
    backgroundColor: "#E7D9F2",
    padding: 18,
    borderRadius: 20,
    marginBottom: 12,
  },

  selectedCard: {
    backgroundColor: "#D2B5E6",
  },

  text: {
    fontSize: 16,
    fontWeight: "600",
  },

  button: {
    backgroundColor: "#F7A6C6",
    padding: 18,
    borderRadius: 30,
    marginTop: 20,
    alignItems: "center",
  },

  buttonText: {
    fontWeight: "bold",
    fontSize: 16,
  },

  skip: {
    textAlign: "center",
    marginTop: 15,
    color: "#666",
  },
});
