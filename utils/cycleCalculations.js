// ── Cycle calculations — Flo-style ──────────────────────────────────────────
// Supports variable cycle length (default 28) and period length (default 5).
// All dates are ISO strings "YYYY-MM-DD".

export const DEFAULT_CYCLE_LENGTH = 28;
export const DEFAULT_PERIOD_LENGTH = 5;

function localISO(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function addDays(isoDate, days) {
  const d = new Date(isoDate + "T12:00:00");
  d.setDate(d.getDate() + days);
  return localISO(d);
}

function diffDays(isoA, isoB) {
  const a = new Date(isoA + "T12:00:00");
  const b = new Date(isoB + "T12:00:00");
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

// ── Phase boundaries (relative to cycle day 1) ──────────────────────────────
// Menstrual  : days 1 – periodLength
// Follicular : periodLength+1 – ovulationDay-2
// Ovulation  : ovulationDay-1 – ovulationDay+1  (3-day window)
// Luteal     : ovulationDay+2 – cycleLength
//
// Ovulation typically occurs 14 days before end of cycle.
export function getPhaseForCycleDay(cycleDay, cycleLength, periodLength) {
  const ovulationDay = cycleLength - 14; // e.g. day 14 for 28-day cycle
  if (cycleDay <= periodLength) return "Menstrual";
  if (cycleDay < ovulationDay - 1) return "Follicular";
  if (cycleDay <= ovulationDay + 1) return "Ovulation";
  return "Luteal";
}

// ── Main calculation ─────────────────────────────────────────────────────────
export function getCycleInfo(lastPeriodDate, cycleLength = DEFAULT_CYCLE_LENGTH, periodLength = DEFAULT_PERIOD_LENGTH) {
  const today = localISO();
  const daysSinceStart = diffDays(lastPeriodDate, today);

  // Which cycle number are we on?
  const cycleNumber = Math.floor(daysSinceStart / cycleLength);
  // Current cycle start
  const currentCycleStart = addDays(lastPeriodDate, cycleNumber * cycleLength);
  // Day within current cycle (1-based)
  const cycleDay = diffDays(currentCycleStart, today) + 1;
  const phase = getPhaseForCycleDay(cycleDay, cycleLength, periodLength);

  // Next period start
  const nextPeriodStart = addDays(currentCycleStart, cycleLength);
  const daysUntilNextPeriod = diffDays(today, nextPeriodStart);

  // Fertile window: ovulation ±2 days
  const ovulationDay = cycleLength - 14;
  const fertileStart = addDays(currentCycleStart, ovulationDay - 3);
  const fertileEnd = addDays(currentCycleStart, ovulationDay + 1);
  const ovulationDate = addDays(currentCycleStart, ovulationDay - 1);

  // Days until ovulation
  const daysUntilOvulation = diffDays(today, ovulationDate);

  return {
    cycleDay,
    cycleLength,
    periodLength,
    phase,
    currentCycleStart,
    nextPeriodStart,
    daysUntilNextPeriod,
    ovulationDate,
    daysUntilOvulation,
    fertileStart,
    fertileEnd,
    today,
  };
}

// ── Calendar dot types for a given month ─────────────────────────────────────
// Returns a map: { "YYYY-MM-DD": "period" | "fertile" | "ovulation" | "predicted" }
export function getCalendarDots(lastPeriodDate, cycleLength, periodLength, monthsAhead = 3) {
  const dots = {};
  const today = localISO();

  for (let c = -1; c <= monthsAhead; c++) {
    const cycleStart = addDays(lastPeriodDate, c * cycleLength);
    const ovDay = cycleLength - 14;

    // Period days
    for (let d = 0; d < periodLength; d++) {
      const iso = addDays(cycleStart, d);
      dots[iso] = iso <= today ? "period" : "predicted_period";
    }
    // Fertile window
    for (let d = ovDay - 3; d <= ovDay + 1; d++) {
      const iso = addDays(cycleStart, d);
      if (!dots[iso]) dots[iso] = iso <= today ? "fertile" : "predicted_fertile";
    }
    // Ovulation
    const ovIso = addDays(cycleStart, ovDay - 1);
    dots[ovIso] = ovIso <= today ? "ovulation" : "predicted_ovulation";
  }

  return dots;
}

// ── Phase metadata (locale keys) ─────────────────────────────────────────────
export function getPhaseAdvice(phase) {
  const keys = {
    Menstrual: "cycle_advice_menstrual",
    Follicular: "cycle_advice_follicular",
    Ovulation: "cycle_advice_ovulation",
    Luteal: "cycle_advice_luteal",
  };
  return keys[phase] || "";
}

export function getFoodAdvice(phase) {
  const keys = {
    Menstrual: "cycle_food_menstrual",
    Follicular: "cycle_food_follicular",
    Ovulation: "cycle_food_ovulation",
    Luteal: "cycle_food_luteal",
  };
  return keys[phase] || "";
}

export function getWorkoutAdvice(phase) {
  const keys = {
    Menstrual: "cycle_workout_menstrual",
    Follicular: "cycle_workout_follicular",
    Ovulation: "cycle_workout_ovulation",
    Luteal: "cycle_workout_luteal",
  };
  return keys[phase] || "";
}

export function getCalorieAdjustment(phase) {
  switch (phase) {
    case "Menstrual": return 100;
    case "Luteal": return 150;
    default: return 0;
  }
}

export function getMoodInfo(phase) {
  switch (phase) {
    case "Menstrual":  return { mood: "cycle_mood_menstrual",  why: "cycle_why_menstrual",  color: "#FCA5A5", emoji: "🌧️" };
    case "Follicular": return { mood: "cycle_mood_follicular", why: "cycle_why_follicular", color: "#86EFAC", emoji: "🌱" };
    case "Ovulation":  return { mood: "cycle_mood_ovulation",  why: "cycle_why_ovulation",  color: "#FDE047", emoji: "✨" };
    case "Luteal":     return { mood: "cycle_mood_luteal",     why: "cycle_why_luteal",     color: "#C4B5FD", emoji: "🌙" };
    default:           return { mood: "", why: "", color: "#F3F4F6", emoji: "🌸" };
  }
}

// Legacy — kept for backward compat with calendar.js
export function getCyclePhase(lastPeriodDate, cycleLength = DEFAULT_CYCLE_LENGTH, periodLength = DEFAULT_PERIOD_LENGTH) {
  return getCycleInfo(lastPeriodDate, cycleLength, periodLength).phase;
}
