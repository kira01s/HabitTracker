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
    case "sleepTracker":
      router.push("/tools/sleepTracker");
      break;
    case "cycleTracker":
      router.push("/tools/cycleTracker");
      break;
    case "quitSmoking":
      router.push("/tools/quitSmoking");
      break;
    default:
      console.log("Tool not found:", tool);
  }
}
