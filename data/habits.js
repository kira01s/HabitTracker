export const habits = [
  // ── HEALTH ──────────────────────────────────────────
  {
    name: "Drink water",
    emoji: "💧",
    category: "Health",
    tools: ["waterCalculator", "waterTracking"],
    trackerType: "water",
    params: [
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
    toolNote:
      "Your daily water goal will be set automatically from the Water Calculator.",
    toolLink: "/tools/waterCalculator",
    toolLinkLabel: "Open Water Calculator",
  },
  {
    name: "Eat healthy",
    emoji: "🥗",
    category: "Health",
    tools: ["calorieCalculator"],
    params: [
      {
        key: "mealsPerDay",
        label: "Healthy meals per day",
        placeholder: "e.g. 3",
        unit: "meals",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
    toolNote: "Use the Calorie Calculator to find your daily calorie needs.",
    toolLink: "/tools/calorieCalculator",
    toolLinkLabel: "Open Calorie Calculator",
  },
  {
    name: "Eat more protein",
    emoji: "🍗",
    category: "Health",
    tools: ["calorieCalculator"],
    params: [
      {
        key: "dailyGoal",
        label: "Daily protein goal (g)",
        placeholder: "e.g. 120",
        unit: "g",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
    toolNote: "Use the Calorie Calculator to find your protein needs.",
    toolLink: "/tools/calorieCalculator",
    toolLinkLabel: "Open Calorie Calculator",
  },
  {
    name: "Eat less sugar",
    emoji: "🍬",
    category: "Health",
    tools: [],
    params: [
      {
        key: "maxSugar",
        label: "Max sugar per day (g)",
        placeholder: "e.g. 25",
        unit: "g",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 21",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "No junk food",
    emoji: "🍕",
    category: "Health",
    tools: [],
    params: [
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Intermittent fasting",
    emoji: "⏱️",
    category: "Health",
    tools: [],
    trackerType: "fasting",
    params: [
      {
        key: "fastingHours",
        label: "Fasting window (hours)",
        placeholder: "e.g. 16",
        unit: "h",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },

  // ── FITNESS ─────────────────────────────────────────
  {
    name: "Walk",
    emoji: "🚶",
    category: "Fitness",
    tools: ["calorieCalculator"],
    params: [
      {
        key: "steps",
        label: "Daily steps goal",
        placeholder: "e.g. 10000",
        unit: "steps",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
    toolNote:
      "Use the Calorie Calculator to see how walking affects your energy balance.",
    toolLink: "/tools/calorieCalculator",
    toolLinkLabel: "Open Calorie Calculator",
  },
  {
    name: "Run",
    emoji: "🏃",
    category: "Fitness",
    tools: ["calorieCalculator"],
    params: [
      {
        key: "distance",
        label: "Daily distance goal",
        placeholder: "e.g. 5",
        unit: "km",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
    toolNote: "Use the Calorie Calculator to track your energy expenditure.",
    toolLink: "/tools/calorieCalculator",
    toolLinkLabel: "Open Calorie Calculator",
  },
  {
    name: "Go to the gym",
    emoji: "🏋️",
    category: "Fitness",
    tools: ["calorieCalculator", "cycleTracker"],
    params: [
      {
        key: "timesPerWeek",
        label: "Times per week",
        placeholder: "e.g. 4",
        unit: "x/week",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 60",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
    toolNote:
      "Use the Calorie Calculator and Cycle Tracker to optimize your training.",
    toolLink: "/tools/calorieCalculator",
    toolLinkLabel: "Open Calorie Calculator",
  },
  {
    name: "Home workout",
    emoji: "💪",
    category: "Fitness",
    tools: ["calorieCalculator"],
    params: [
      {
        key: "duration",
        label: "Session duration (min)",
        placeholder: "e.g. 30",
        unit: "min",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
    toolNote:
      "Use the Calorie Calculator to find your energy needs for training.",
    toolLink: "/tools/calorieCalculator",
    toolLinkLabel: "Open Calorie Calculator",
  },
  {
    name: "Stretch",
    emoji: "🤸",
    category: "Fitness",
    tools: [],
    params: [
      {
        key: "duration",
        label: "Daily stretching (min)",
        placeholder: "e.g. 15",
        unit: "min",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Do yoga",
    emoji: "🧘",
    category: "Fitness",
    tools: [],
    params: [
      {
        key: "duration",
        label: "Session duration (min)",
        placeholder: "e.g. 20",
        unit: "min",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Cycling",
    emoji: "🚴",
    category: "Fitness",
    tools: ["calorieCalculator"],
    params: [
      {
        key: "distance",
        label: "Daily distance (km)",
        placeholder: "e.g. 15",
        unit: "km",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
    toolNote: "Use the Calorie Calculator to track your energy expenditure.",
    toolLink: "/tools/calorieCalculator",
    toolLinkLabel: "Open Calorie Calculator",
  },
  {
    name: "Swimming",
    emoji: "🏊",
    category: "Fitness",
    tools: [],
    params: [
      {
        key: "laps",
        label: "Laps per session",
        placeholder: "e.g. 20",
        unit: "laps",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Jump rope",
    emoji: "🪢",
    category: "Fitness",
    tools: [],
    params: [
      {
        key: "minutes",
        label: "Minutes per day",
        placeholder: "e.g. 10",
        unit: "min",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },

  // ── SLEEP ───────────────────────────────────────────
  {
    name: "Sleep better",
    emoji: "🌙",
    category: "Sleep",
    tools: ["sleepTracker"],
    trackerType: "sleep",
    params: [
      {
        key: "targetHours",
        label: "Target sleep hours (optional)",
        placeholder: "e.g. 8",
        unit: "hrs",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
    toolNote:
      "Log your sleep daily in the Sleep Tracker to see patterns and get personalized tips.",
    toolLink: "/tools/sleepTracker",
    toolLinkLabel: "Open Sleep Tracker",
  },
  {
    name: "No screen before bed",
    emoji: "📵",
    category: "Sleep",
    tools: [],
    params: [
      {
        key: "minutesBefore",
        label: "Minutes before bed",
        placeholder: "e.g. 60",
        unit: "min",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },

  // ── MENTAL ──────────────────────────────────────────
  {
    name: "Meditate",
    emoji: "🧠",
    category: "Mental",
    tools: [],
    params: [
      {
        key: "duration",
        label: "Session duration (min)",
        placeholder: "e.g. 10",
        unit: "min",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Journal",
    emoji: "📓",
    category: "Mental",
    tools: [],
    params: [
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Breathing exercises",
    emoji: "🫁",
    category: "Mental",
    tools: [],
    params: [
      {
        key: "duration",
        label: "Session duration (min)",
        placeholder: "e.g. 5",
        unit: "min",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },

  // ── LEARNING ────────────────────────────────────────
  {
    name: "Study",
    emoji: "📚",
    category: "Learning",
    tools: [],
    params: [
      {
        key: "hours",
        label: "Hours per day",
        placeholder: "e.g. 2",
        unit: "hrs",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Read books",
    emoji: "📖",
    category: "Learning",
    tools: [],
    params: [
      {
        key: "pages",
        label: "Pages per day",
        placeholder: "e.g. 20",
        unit: "pages",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Practice coding",
    emoji: "💻",
    category: "Learning",
    tools: [],
    params: [
      {
        key: "hours",
        label: "Hours per day",
        placeholder: "e.g. 1",
        unit: "hrs",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Learn a language",
    emoji: "🌍",
    category: "Learning",
    tools: [],
    trackerType: "language",
    params: [
      {
        key: "minutes",
        label: "Minutes per day",
        placeholder: "e.g. 20",
        unit: "min",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },

  // ── PRODUCTIVITY ────────────────────────────────────
  {
    name: "Plan the day",
    emoji: "📝",
    category: "Productivity",
    tools: [],
    trackerType: "tasks",
    params: [
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },

  // ── LIFESTYLE ───────────────────────────────────────
  {
    name: "Cook at home",
    emoji: "🍳",
    category: "Lifestyle",
    tools: [],
    params: [
      {
        key: "mealsPerDay",
        label: "Home meals per day",
        placeholder: "e.g. 2",
        unit: "meals",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Spend time in nature",
    emoji: "🌲",
    category: "Lifestyle",
    tools: [],
    params: [
      {
        key: "minutes",
        label: "Minutes outside/day",
        placeholder: "e.g. 30",
        unit: "min",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Clean the house",
    emoji: "🧹",
    category: "Lifestyle",
    tools: [],
    params: [
      {
        key: "timesPerWeek",
        label: "Times per week",
        placeholder: "e.g. 3",
        unit: "x/week",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },

  // ── LIFESTYLE (new habits) ──────────────────────────────────────────
  {
    name: "Medication",
    emoji: "💊",
    category: "Health",
    tools: [],
    params: [
      {
        key: "timesPerDay",
        label: "Times per day",
        placeholder: "e.g. 2",
        unit: "x/day",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Therapy",
    emoji: "🧘",
    category: "Mental",
    tools: [],
    params: [
      {
        key: "timesPerWeek",
        label: "Sessions per week",
        placeholder: "e.g. 1",
        unit: "x/week",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 60",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Laundry",
    emoji: "🧺",
    category: "Lifestyle",
    tools: [],
    params: [
      {
        key: "timesPerWeek",
        label: "Times per week",
        placeholder: "e.g. 2",
        unit: "x/week",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Family time",
    emoji: "👨‍👩‍👧",
    category: "Lifestyle",
    tools: [],
    params: [
      {
        key: "timesPerWeek",
        label: "Times per week",
        placeholder: "e.g. 3",
        unit: "x/week",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Creative hobby",
    emoji: "🎨",
    category: "Lifestyle",
    tools: [],
    params: [
      {
        key: "minutes",
        label: "Minutes per day",
        placeholder: "e.g. 30",
        unit: "min",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },

  // ── FINANCE ─────────────────────────────────────────
  {
    name: "Finance Tracker",
    emoji: "💰",
    category: "Finance",
    tools: [],
    trackerType: "finance",
    params: [
      {
        key: "monthlyBudget",
        label: "Monthly budget",
        placeholder: "e.g. 3000",
        unit: "RON",
        keyboardType: "numeric",
      },
      {
        key: "savingsGoal",
        label: "Savings goal",
        placeholder: "e.g. 10000",
        unit: "RON",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 90",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },

  // ── BREAK HABITS ────────────────────────────────────
  {
    name: "Quit smoking",
    emoji: "🚭",
    category: "Break habits",
    tools: [],
    trackerType: "smoking",
    params: [
      {
        key: "cigarettesPerDay",
        label: "Current cigarettes/day",
        placeholder: "e.g. 10",
        unit: "cig/day",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Reduce alcohol",
    emoji: "🍺",
    category: "Break habits",
    tools: [],
    params: [
      {
        key: "maxDrinks",
        label: "Max drinks per week",
        placeholder: "e.g. 2",
        unit: "drinks",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Limit social media",
    emoji: "📱",
    category: "Break habits",
    tools: [],
    params: [
      {
        key: "maxMinutes",
        label: "Max minutes/day",
        placeholder: "e.g. 30",
        unit: "min",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Stop nail biting",
    emoji: "✋",
    category: "Break habits",
    tools: [],
    params: [
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 21",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
  {
    name: "Reduce caffeine",
    emoji: "☕",
    category: "Break habits",
    tools: [],
    params: [
      {
        key: "maxCups",
        label: "Max cups per day",
        placeholder: "e.g. 1",
        unit: "cups",
        keyboardType: "numeric",
      },
      {
        key: "days",
        label: "Challenge duration",
        placeholder: "e.g. 30",
        unit: "days",
        keyboardType: "numeric",
      },
    ],
  },
];
