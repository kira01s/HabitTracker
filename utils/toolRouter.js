import { router } from "expo-router";

export function openTool(tool) {
  switch (tool) {
    case "waterTracking":
      router.push("/tools/waterTracking");
      break;

    case "waterCalculator":
      router.push("/tools/waterCalculator");
      break;

    case "calorieCalculator":
      router.push("/tools/calorieCalculator");
      break;

    case "caloriesBurned":
      router.push("/tools/caloriesBurned");
      break;

    case "workoutHistory":
      router.push("/tools/workoutHistory");
      break;

    case "quitTracker":
      router.push("/tools/quitTracker");
      break;

    case "journalEntries":
      router.push("/tools/journalEntries");
      break;

    case "studyTimer":
      router.push("/tools/studyTimer");
      break;

    case "sleepTracking":
      router.push("/tools/sleepTracking");
      break;

    case "financePlanner":
      router.push("/tools/financePlanner");
      break;

    case "cycleTracker":
      router.push("/tools/cycleTracker");
      break;

    default:
      console.log("Tool not implemented yet:", tool);
  }
}
