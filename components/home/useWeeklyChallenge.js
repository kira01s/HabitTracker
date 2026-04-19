import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";

function localISO(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function getWeekStart() {
  const d = new Date();
  const diff = d.getDay() === 0 ? -6 : 1 - d.getDay();
  const monday = new Date(d);
  monday.setDate(d.getDate() + diff);
  return localISO(monday);
}

export function getWeekDates() {
  const d = new Date();
  const diff = d.getDay() === 0 ? -6 : 1 - d.getDay();
  const monday = new Date(d);
  monday.setDate(d.getDate() + diff);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    return localISO(day);
  });
}

function getWeekEnd(weekStart) {
  const d = new Date(weekStart + "T12:00:00");
  d.setDate(d.getDate() + 6);
  return localISO(d);
}

export function useWeeklyChallenge() {
  const TARGET = 7;
  const XP_PER_DAY = 50;

  const [selectedChallenges, setSelectedChallenges] = useState([]);
  const [doneDatesMap, setDoneDatesMap] = useState({});
  const [userStreak, setUserStreak] = useState(0);
  const [history, setHistory] = useState([]);
  const [weekPrompt, setWeekPrompt] = useState(null);
  const [limitToast, setLimitToast] = useState(false);
  const [ready, setReady] = useState(false);

  const selectedRef = useRef([]);
  const datesMapRef = useRef({});
  const streakRef = useRef({ count: 0, lastDate: null });
  const toastTimer = useRef(null);
  const migrationDone = useRef(false);

  // ── Save history entry ──────────────────────────────────────
  const archiveWeek = useCallback(async (challenges, datesMap, weekStart) => {
    const validChs = (challenges || []).filter(ch => ch && ch?.id);
    if (!validChs || validChs.length === 0) return;
    const weekEnd = getWeekEnd(weekStart);
    const entry = {
      weekStart,
      weekEnd,
      challenges: validChs.map(ch => ({
        ...ch,
        daysCompleted: (datesMap[ch?.id] || []).length,
      })),
    };
    const raw = await AsyncStorage.getItem("weeklyHistory").catch(() => null);
    const existing = raw ? JSON.parse(raw) : [];
    // Avoid duplicate entries for same week
    const deduped = existing.filter(e => e.weekStart !== weekStart);
    const updated = [entry, ...deduped].slice(0, 12); // keep last 12 weeks
    await AsyncStorage.setItem("weeklyHistory", JSON.stringify(updated)).catch(() => {});
    setHistory(updated);
  }, []);

  // ── Load everything ─────────────────────────────────────────
  const loadAll = useCallback(async () => {
    if (!migrationDone.current) return; // wait for migration
    setReady(false);
    const currentWeekStart = getWeekStart();
    const weekDates = getWeekDates();
    const weekSet = new Set(weekDates);

    // Load history — sanitize null entries
    const histRaw = await AsyncStorage.getItem("weeklyHistory").catch(() => null);
    if (histRaw) {
      try {
        const parsed = JSON.parse(histRaw) || [];
        const clean = parsed
          .filter(e => e && e.weekStart)
          .map(e => ({
            ...e,
            challenges: (e.challenges || []).filter(c => c && c?.id),
          }));
        setHistory(clean);
        await AsyncStorage.setItem("weeklyHistory", JSON.stringify(clean)).catch(() => {});
      } catch { setHistory([]); }
    }

    // Check last week start
    const lastWeekStartRaw = await AsyncStorage.getItem("weeklyLastWeekStart").catch(() => null);
    const lastWeekStart = lastWeekStartRaw || null;
    const isNewWeek = lastWeekStart !== null && lastWeekStart !== currentWeekStart;

    // Load selected challenges
    const sc = await AsyncStorage.getItem("weeklySelectedChallenges").catch(() => null);
    let loadedChallenges = [];
    if (sc) {
      const parsed = JSON.parse(sc) || [];
      loadedChallenges = parsed.filter(ch => ch && typeof ch === "object" && ch?.id);
      await AsyncStorage.setItem("weeklySelectedChallenges", JSON.stringify(loadedChallenges)).catch(() => {});
    } else {
      const old = await AsyncStorage.getItem("weeklySelectedChallenge").catch(() => null);
      if (old) {
        const p = JSON.parse(old);
        if (p && typeof p === "object" && p.id) loadedChallenges = [p];
      }
    }

    // Load dates map
    const dm = await AsyncStorage.getItem("weeklyDatesMap").catch(() => null);
    let loadedDatesMap = {};
    if (dm) {
      const raw = JSON.parse(dm);
      for (const [id, dates] of Object.entries(raw)) {
        loadedDatesMap[id] = (dates || []).filter(d => weekSet.has(d));
      }
    } else {
      const old = await AsyncStorage.getItem("weeklyChallenge").catch(() => null);
      if (old && loadedChallenges.length > 0) {
        const { doneDates = [] } = JSON.parse(old);
        loadedDatesMap[loadedChallenges[0]?.id] = doneDates.filter(d => weekSet.has(d));
      }
    }

    // New week transition
    if (isNewWeek && loadedChallenges.length > 0) {
      // Archive previous week's progress
      const prevDm = await AsyncStorage.getItem("weeklyDatesMap").catch(() => null);
      let prevDatesMap = {};
      if (prevDm) {
        const raw = JSON.parse(prevDm);
        // prev week dates (not this week)
        for (const [id, dates] of Object.entries(raw)) {
          prevDatesMap[id] = (dates || []).filter(d => !weekSet.has(d));
        }
      }
      await archiveWeek(loadedChallenges, prevDatesMap, lastWeekStart);

      // Reset progress for new week
      loadedDatesMap = {};
      await AsyncStorage.setItem("weeklyDatesMap", JSON.stringify({})).catch(() => {});

      // Set prompt
      setWeekPrompt({ prevChallenges: loadedChallenges.filter(ch => ch && ch?.id), prevWeekStart: lastWeekStart });
    }

    // Save current week start
    await AsyncStorage.setItem("weeklyLastWeekStart", currentWeekStart).catch(() => {});

    selectedRef.current = loadedChallenges;
    setSelectedChallenges(loadedChallenges);
    datesMapRef.current = loadedDatesMap;
    setDoneDatesMap(loadedDatesMap);

    // Streak
    const sr = await AsyncStorage.getItem("userStreak").catch(() => null);
    if (sr) {
      const s = JSON.parse(sr);
      const todayISO = localISO();
      const yest = new Date(); yest.setDate(yest.getDate() - 1);
      const alive = s.lastDate === todayISO || s.lastDate === localISO(yest);
      const count = alive ? s.count : 0;
      streakRef.current = { count, lastDate: s.lastDate };
      setUserStreak(count);
    }
    setReady(true);
  }, [archiveWeek]);

  useEffect(() => {
    const migrate = async () => {
      // One-time migration: wipe all weekly challenge storage if corrupted
      const migrated = await AsyncStorage.getItem("wc_migration_v4").catch(() => null);
      if (!migrated) {
        await AsyncStorage.multiRemove([
          "weeklySelectedChallenges",
          "weeklySelectedChallenge",
          "weeklyDatesMap",
          "weeklyChallenge",
          "weeklyHistory",
          "weeklyLastWeekStart",
          "wc_reminders",
        ]).catch(() => {});
        await AsyncStorage.setItem("wc_migration_v4", "1").catch(() => {});
      }
      migrationDone.current = true;
      // Reset all state to defaults after wipe
      setSelectedChallenges([]);
      setDoneDatesMap({});
      setHistory([]);
      setWeekPrompt(null);
      selectedRef.current = [];
      datesMapRef.current = {};
      loadAll();
    };
    migrate();
  }, []);

  // ── Show limit toast ────────────────────────────────────────
  const showLimitToast = useCallback(() => {
    setLimitToast(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setLimitToast(false), 3000);
  }, []);

  // ── Toggle challenge (add/remove, max 2) ────────────────────
  const toggleChallenge = useCallback(async (challenge) => {
    const existing = selectedRef.current.filter(Boolean);
    const idx = existing.findIndex(c => c?.id === challenge?.id);
    let updated;
    let newMap = { ...datesMapRef.current };

    if (idx >= 0) {
      // Remove
      updated = existing.filter(c => c?.id !== challenge?.id);
    } else if (existing.length < 2) {
      // Add
      updated = [...existing, challenge];
      if (!newMap[challenge?.id]) newMap[challenge?.id] = [];
    } else {
      // At limit — show toast, do nothing
      showLimitToast();
      return false; // signal: not added
    }

    selectedRef.current = updated;
    setSelectedChallenges(updated);
    datesMapRef.current = newMap;
    setDoneDatesMap(newMap);
    await AsyncStorage.setItem("weeklySelectedChallenges", JSON.stringify(updated)).catch(() => {});
    await AsyncStorage.setItem("weeklyDatesMap", JSON.stringify(newMap)).catch(() => {});
    return true;
  }, [showLimitToast]);

  // ── Week prompt: continue same challenges ───────────────────
  const continueChallenge = useCallback(async () => {
    setWeekPrompt(null);
    // challenges already loaded, just clear prompt
  }, []);

  // ── Week prompt: start fresh ────────────────────────────────
  const startFresh = useCallback(async () => {
    selectedRef.current = [];
    datesMapRef.current = {};
    setSelectedChallenges([]);
    setDoneDatesMap({});
    setWeekPrompt(null);
    await AsyncStorage.setItem("weeklySelectedChallenges", JSON.stringify([])).catch(() => {});
    await AsyncStorage.setItem("weeklyDatesMap", JSON.stringify({})).catch(() => {});
  }, []);

  // ── Mark specific challenge done today ──────────────────────
  const markDoneToday = useCallback(async (challengeId) => {
    const todayISO = localISO();
    const current = datesMapRef.current[challengeId] || [];
    if (current.includes(todayISO)) return;
    const updated = [...current, todayISO];
    const newMap = { ...datesMapRef.current, [challengeId]: updated };
    datesMapRef.current = newMap;
    setDoneDatesMap(newMap);
    await AsyncStorage.setItem("weeklyDatesMap", JSON.stringify(newMap)).catch(() => {});
  }, []);

  // ── Unmark done today (undo) ───────────────────────────────
  const unmarkDoneToday = useCallback(async (challengeId) => {
    const todayISO = localISO();
    const current = datesMapRef.current[challengeId] || [];
    if (!current.includes(todayISO)) return;
    const updated = current.filter(d => d !== todayISO);
    const newMap = { ...datesMapRef.current, [challengeId]: updated };
    datesMapRef.current = newMap;
    setDoneDatesMap(newMap);
    await AsyncStorage.setItem("weeklyDatesMap", JSON.stringify(newMap)).catch(() => {});
  }, []);

  // ── Archive a removed challenge into current week's history ─
  const archiveRemovedChallenge = useCallback(async (challenge, doneDates) => {
    if (!doneDates || doneDates.length === 0) return;
    const currentWeekStart = getWeekStart();
    const weekEnd = getWeekEnd(currentWeekStart);
    const challengeEntry = { ...challenge, daysCompleted: doneDates.length };
    const raw = await AsyncStorage.getItem("weeklyHistory").catch(() => null);
    const existing = raw ? JSON.parse(raw) : [];
    const existingEntry = existing.find(e => e.weekStart === currentWeekStart);
    let updated;
    if (existingEntry) {
      const merged = [
        ...existingEntry.challenges.filter(c => c?.id !== challenge?.id),
        challengeEntry,
      ];
      const updatedEntry = { ...existingEntry, challenges: merged };
      updated = [updatedEntry, ...existing.filter(e => e.weekStart !== currentWeekStart)].slice(0, 12);
    } else {
      updated = [{ weekStart: currentWeekStart, weekEnd, challenges: [challengeEntry] }, ...existing].slice(0, 12);
    }
    await AsyncStorage.setItem("weeklyHistory", JSON.stringify(updated)).catch(() => {});
    setHistory(updated);
  }, []);

  // ── Mark ALL done today ─────────────────────────────────────
  const markAllDoneToday = useCallback(async () => {
    const todayISO = localISO();
    const newMap = { ...datesMapRef.current };
    let changed = false;
    for (const ch of selectedRef.current) {
      if (!(newMap[ch?.id] || []).includes(todayISO)) {
        newMap[ch?.id] = [...(newMap[ch?.id] || []), todayISO];
        changed = true;
      }
    }
    if (!changed) return;
    datesMapRef.current = newMap;
    setDoneDatesMap(newMap);
    await AsyncStorage.setItem("weeklyDatesMap", JSON.stringify(newMap)).catch(() => {});
  }, []);

  const markStreakToday = useCallback(async () => {
    const todayISO = localISO();
    const { count, lastDate } = streakRef.current;
    if (lastDate === todayISO) return;
    const yest = new Date(); yest.setDate(yest.getDate() - 1);
    const yesterdayISO = localISO(yest);
    const newCount = lastDate === yesterdayISO ? count + 1 : 1;
    streakRef.current = { count: newCount, lastDate: todayISO };
    setUserStreak(newCount);
    AsyncStorage.setItem("userStreak", JSON.stringify({ count: newCount, lastDate: todayISO })).catch(() => {});
  }, []);

  const getDoneDates = useCallback((id) => doneDatesMap[id] || [], [doneDatesMap]);

  const todayISO = localISO();
  const validChallenges = selectedChallenges.filter(ch => ch && typeof ch === "object" && ch?.id);
  const combinedDoneDates = [...new Set(Object.values(doneDatesMap).flat())];
  const allDoneToday = validChallenges.length > 0 &&
    validChallenges.every(ch => (doneDatesMap[ch?.id] || []).includes(todayISO));

  const clearHistory = useCallback(async () => {
    setHistory([]);
    await AsyncStorage.removeItem("weeklyHistory").catch(() => {});
  }, []);

  return {
    selectedChallenges: validChallenges,
    toggleChallenge,
    getDoneDates,
    markDoneToday,
    markAllDoneToday,
    allDoneToday,
    history,
    clearHistory,
    weekPrompt,
    continueChallenge,
    startFresh,
    limitToast,
    thisWeekDone: combinedDoneDates.length,
    target: TARGET,
    xpPerDay: XP_PER_DAY,
    doneDates: combinedDoneDates,
    selectedChallenge: validChallenges[0] || null,
    markChallengeToday: markAllDoneToday,
    saveSelectedChallenge: toggleChallenge,
    userStreak,
    markStreakToday,
    reload: loadAll,
    unmarkDoneToday,
    archiveRemovedChallenge,
    ready,
  };
}
