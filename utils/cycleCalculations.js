export function getCyclePhase(lastPeriodDate) {
  const start = new Date(lastPeriodDate);
  const today = new Date();

  const diffDays = Math.floor((today - start) / (1000 * 60 * 60 * 24));

  const day = diffDays % 28;

  if (day <= 5) return "Menstrual";
  if (day <= 13) return "Follicular";
  if (day <= 16) return "Ovulation";

  return "Luteal";
}

export function getPhaseAdvice(phase) {
  switch (phase) {
    case "Menstrual":
      return "Your body needs rest. Light activity and iron-rich foods are helpful.";

    case "Follicular":
      return "Energy is increasing. Great time for workouts and new habits.";

    case "Ovulation":
      return "Peak energy and performance. Perfect for intense workouts.";

    case "Luteal":
      return "You may feel more hungry or tired. Focus on recovery and balanced meals.";

    default:
      return "";
  }
}

export function getFoodAdvice(phase) {
  switch (phase) {
    case "Menstrual":
      return "Iron-rich foods like spinach, lentils and red meat help replenish iron.";

    case "Follicular":
      return "Fresh foods, fruits and lean protein support rising energy levels.";

    case "Ovulation":
      return "Balanced meals with protein and healthy fats help sustain high energy.";

    case "Luteal":
      return "Cravings are normal. Magnesium-rich foods like dark chocolate and nuts can help.";

    default:
      return "";
  }
}

export function getWorkoutAdvice(phase) {
  switch (phase) {
    case "Menstrual":
      return "Light yoga, stretching or walking are recommended.";

    case "Follicular":
      return "Great time for strength training and trying new workouts.";

    case "Ovulation":
      return "Peak strength and endurance. High intensity workouts work well.";

    case "Luteal":
      return "Moderate workouts, walking or light gym sessions are recommended.";

    default:
      return "";
  }
}

export function getCalorieAdjustment(phase) {
  switch (phase) {
    case "Menstrual":
      return 100;

    case "Follicular":
      return 0;

    case "Ovulation":
      return 0;

    case "Luteal":
      return 150;

    default:
      return 0;
  }
}

export function getMoodInfo(phase) {
  switch (phase) {
    case "Menstrual":
      return {
        mood: "You may feel tired, crampy, or emotional.",
        why: "Estrogen and progesterone drop sharply. This hormonal shift affects mood, energy, and pain sensitivity.",
        color: "#FCA5A5",
        emoji: "🌧️",
      };
    case "Follicular":
      return {
        mood: "Energy is rising — you feel motivated and creative.",
        why: "Estrogen rises steadily, boosting serotonin and dopamine. This is your natural confidence window.",
        color: "#86EFAC",
        emoji: "🌱",
      };
    case "Ovulation":
      return {
        mood: "You feel your best — confident, energetic, social.",
        why: "Estrogen peaks and LH surges, maximizing energy, libido, and mood. Your highest performance window.",
        color: "#FDE047",
        emoji: "✨",
      };
    case "Luteal":
      return {
        mood: "You may feel bloated, anxious, or tired. Cravings increase.",
        why: "Progesterone rises and estrogen drops, triggering PMS symptoms like mood swings and food cravings.",
        color: "#C4B5FD",
        emoji: "🌙",
      };
    default:
      return { mood: "", why: "", color: "#F3F4F6", emoji: "🌸" };
  }
}
