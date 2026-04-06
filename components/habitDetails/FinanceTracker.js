import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import { useLanguage } from "../../context/LanguageContext";

const TODAY = new Date().toDateString();

const CURRENCIES = [
  { code: "RON", symbol: "RON", flag: "🇷🇴" },
  { code: "EUR", symbol: "€",   flag: "🇪🇺" },
  { code: "USD", symbol: "$",   flag: "🇺🇸" },
  { code: "GBP", symbol: "£",   flag: "🇬🇧" },
  { code: "MDL", symbol: "MDL", flag: "🇲🇩" },
  { code: "UAH", symbol: "₴",   flag: "🇺🇦" },
];

const FINANCE_CATEGORIES = [
  "Food","Groceries","Transport","Rent","Utilities",
  "Entertainment","Shopping","Health","Personal Care",
  "Education","Travel","Insurance","Subscriptions",
  "Sports","Gifts","Other",
];
const CAT_COLORS = {
  Food: "#F59E0B", Groceries: "#84CC16", Transport: "#3B82F6",
  Rent: "#6366F1", Utilities: "#0EA5E9", Entertainment: "#8B5CF6",
  Shopping: "#EC4899", Health: "#10B981", "Personal Care": "#F472B6",
  Education: "#06B6D4", Travel: "#F97316", Insurance: "#64748B",
  Subscriptions: "#A855F7", Sports: "#22C55E", Gifts: "#EF4444", Other: "#6B7280",
};
const CAT_EMOJIS = {
  Food: "🍔", Groceries: "🛒", Transport: "🚗",
  Rent: "🏠", Utilities: "💡", Entertainment: "🎬",
  Shopping: "🛍️", Health: "💊", "Personal Care": "🧴",
  Education: "📚", Travel: "✈️", Insurance: "🛡️",
  Subscriptions: "📱", Sports: "🏋️", Gifts: "🎁", Other: "📦",
};

// Parse "DD/MM/YYYY" → months remaining from now
export function monthsUntil(dateStr) {
  if (!dateStr) return null;
  const parts = dateStr.split("/");
  if (parts.length !== 3) return null;
  const d = parseInt(parts[0]);
  const m = parseInt(parts[1]) - 1;
  const y = parseInt(parts[2]);
  if (isNaN(d) || isNaN(m) || isNaN(y)) return null;
  const now = new Date();
  const target = new Date(y, m, d);
  if (target <= now) return 1;
  const diff = (y - now.getFullYear()) * 12 + (m - now.getMonth());
  return Math.max(diff, 1);
}

export function generatePlans(budget, goal, currentSavings, avgMonthlyExpenses, targetDate) {
  const remaining    = Math.max(goal - currentSavings, 0);
  const monthsLeft   = monthsUntil(targetDate);
  const maxSaveable  = Math.max(budget - avgMonthlyExpenses, 0);

  if (maxSaveable <= 0 || remaining <= 0) return [];

  const defs = [
    { key: "light",  emoji: "🌱", label: "Light",  pct: 0.25, color: "#10B981", bg: "#F0FDF4" },
    { key: "medium", emoji: "⚖️",  label: "Medium", pct: 0.50, color: "#F59E0B", bg: "#FFFBEB" },
    { key: "hard",   emoji: "🔥", label: "Hard",   pct: 0.80, color: "#EF4444", bg: "#FEF2F2" },
  ];

  return defs.map(d => {
    const save         = Math.max(Math.round(maxSaveable * d.pct), 1);
    const monthsToGoal = Math.ceil(remaining / save);
    const reachDate    = (() => {
      const dt = new Date();
      dt.setMonth(dt.getMonth() + monthsToGoal);
      return dt.toLocaleDateString("en", { month: "long", year: "numeric" });
    })();
    const dailyBudget  = Math.max((budget - save) / 30, 0);
    const vsDeadline   = monthsLeft ? monthsToGoal - monthsLeft : null;

    const projectedByDeadline = monthsLeft
      ? Math.min(currentSavings + save * monthsLeft, goal)
      : null;
    const shortfall = monthsLeft && projectedByDeadline !== null
      ? Math.max(goal - (currentSavings + save * monthsLeft), 0)
      : 0;
    const canReachByDeadline = shortfall === 0;

    return { ...d, save, monthsToGoal, reachDate, dailyBudget, vsDeadline, projectedByDeadline, shortfall, canReachByDeadline };
  });
}

export function FinanceTracker({ habit }) {
  const { t } = useLanguage();

  // ── Persisted state ──
  const [expenses,      setExpenses]      = useState([]);
  const [savings,       setSavings]       = useState(0);
  const [currency,      setCurrency]      = useState("RON");
  const [monthlyBudget, setMonthlyBudget] = useState(parseFloat(habit?.params?.monthlyBudget || 0));
  const [selectedPlan,  setSelectedPlan]  = useState(null);
  const [thisMonthSave, setThisMonthSave] = useState(null);

  // ── UI state ──
  const [showCurrencyPicker, setShowCurrencyPicker]   = useState(false);
  const [showEditBudget,     setShowEditBudget]       = useState(false);
  const [showAddExpense,     setShowAddExpense]        = useState(false);
  const [showAddSavings,     setShowAddSavings]        = useState(false);
  const [showEditSavings,    setShowEditSavings]       = useState(false);
  const [editSavingsVal2,    setEditSavingsVal2]       = useState("");
  const [showSaveAdjust,     setShowSaveAdjust]        = useState(false);
  const [showPlans,          setShowPlans]             = useState(false);
  const [showEditDeadline,   setShowEditDeadline]      = useState(false);
  const [editDeadlineVal,    setEditDeadlineVal]       = useState("");
  const [editBudgetVal,      setEditBudgetVal]         = useState("");
  const [expenseAmount,      setExpenseAmount]         = useState("");
  const [expenseLabel,       setExpenseLabel]          = useState("");
  const [expenseCategory,    setExpenseCategory]       = useState("Food");
  const [addSavingsAmount,   setAddSavingsAmount]      = useState("");
  const [adjustSaveVal,      setAdjustSaveVal]         = useState("");

  // ── From habit.params ──
  const savingsGoal  = parseFloat(habit?.params?.savingsGoal  || 0);
  const [targetDate, setTargetDate] = useState(habit?.params?.targetDate || "");
  const currencySymbol = CURRENCIES.find(c => c.code === currency)?.symbol || currency;
  const selectedCur    = CURRENCIES.find(c => c.code === currency) || CURRENCIES[0];

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(`finance_${habit.name}`);
      if (!stored) return;
      const data = JSON.parse(stored);
      setExpenses(data.expenses || []);
      setSavings(data.savings   || 0);
      if (data.currency)       setCurrency(data.currency);
      if (data.monthlyBudget  != null) setMonthlyBudget(data.monthlyBudget);
      if (data.thisMonthSave  != null) setThisMonthSave(data.thisMonthSave);
      if (data.selectedPlan   != null) setSelectedPlan(data.selectedPlan);
      if (data.targetDate     != null) setTargetDate(data.targetDate);
    } catch (e) {}
  };

  const saveData = async (updates = {}) => {
    try {
      const stored   = await AsyncStorage.getItem(`finance_${habit.name}`);
      const existing = stored ? JSON.parse(stored) : {};
      await AsyncStorage.setItem(`finance_${habit.name}`, JSON.stringify({ ...existing, ...updates }));
    } catch (e) {}
  };

  // ── Calculations ────────────────────────────────────────────
  const now           = new Date();
  const thisMonthName = now.toLocaleDateString("en", { month: "long", year: "numeric" });
  const daysInMonth   = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const remainingDays = Math.max(daysInMonth - now.getDate() + 1, 1);

  const monthExpenses = expenses.filter(e => {
    const d = new Date(e.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const totalSpent = monthExpenses.reduce((sum, e) => sum + e.amount, 0);

  const allMonths = [...new Set(expenses.map(e => {
    const d = new Date(e.date); return `${d.getFullYear()}-${d.getMonth()}`;
  }))];
  const avgMonthlyExpenses = allMonths.length > 0
    ? expenses.reduce((s, e) => s + e.amount, 0) / allMonths.length
    : totalSpent;

  const plans = (savingsGoal > 0 && monthlyBudget > 0)
    ? generatePlans(monthlyBudget, savingsGoal, savings, avgMonthlyExpenses, targetDate)
    : [];

  const monthsLeft       = monthsUntil(targetDate);
  const neededPerMonth   = savingsGoal > 0 && monthsLeft
    ? Math.ceil(Math.max(savingsGoal - savings, 0) / monthsLeft)
    : 0;

  const activePlan       = plans.find(p => p.key === selectedPlan);
  const commitThisMonth  = activePlan
    ? activePlan.save
    : (thisMonthSave !== null ? thisMonthSave : neededPerMonth);

  const spendableBudget  = Math.max(monthlyBudget - commitThisMonth, 0);
  const budgetRemaining  = spendableBudget - totalSpent;
  const dailyAllowance   = budgetRemaining > 0 ? budgetRemaining / remainingDays : 0;
  const overBudget       = budgetRemaining < 0;

  const spendProgress  = spendableBudget > 0 ? Math.min(totalSpent / spendableBudget, 1) : 0;
  const savingsProgress = savingsGoal > 0 ? Math.min(savings / savingsGoal, 1) : 0;

  const groupedExpenses = monthExpenses.reduce((acc, e) => {
    const dk = new Date(e.date).toLocaleDateString("en", { day: "numeric", month: "short" });
    if (!acc[dk]) acc[dk] = [];
    acc[dk].push(e);
    return acc;
  }, {});

  // ── Handlers ──
  const handleCurrencySelect = async (code) => {
    setCurrency(code); setShowCurrencyPicker(false);
    await saveData({ currency: code });
  };

  const saveBudgetEdit = async () => {
    const nb = parseFloat(editBudgetVal);
    if (!isNaN(nb) && nb > 0) {
      setMonthlyBudget(nb);
      await saveData({ monthlyBudget: nb });
    }
    setShowEditBudget(false); setEditBudgetVal("");
  };

  const selectPlan = async (key) => {
    const plan = plans.find(p => p.key === key);
    if (!plan) return;
    setSelectedPlan(key);
    setThisMonthSave(null);
    await saveData({ selectedPlan: key, thisMonthSave: null });
  };

  const applyAdjustSave = async () => {
    const val = parseFloat(adjustSaveVal);
    if (!isNaN(val) && val >= 0) {
      setThisMonthSave(val);
      setSelectedPlan("custom");
      await saveData({ thisMonthSave: val, selectedPlan: "custom" });
    }
    setShowSaveAdjust(false); setAdjustSaveVal("");
  };

  const resetAdjustSave = async () => {
    setThisMonthSave(null);
    await saveData({ thisMonthSave: null });
    setShowSaveAdjust(false);
  };

  const addExpense = async () => {
    const amount = parseFloat(expenseAmount);
    if (!amount || !expenseLabel.trim()) return;
    const expense = { id: Date.now().toString(), amount, label: expenseLabel.trim(), category: expenseCategory, date: TODAY };
    const newExpenses = [expense, ...expenses];
    setExpenses(newExpenses);
    await saveData({ expenses: newExpenses });
    setExpenseAmount(""); setExpenseLabel(""); setShowAddExpense(false);
  };

  const addSavings = async () => {
    const amount = parseFloat(addSavingsAmount);
    if (!amount) return;
    const newSavings = savings + amount;
    setSavings(newSavings);
    await saveData({ savings: newSavings });
    setAddSavingsAmount(""); setShowAddSavings(false);
  };

  const setExactSavings = async () => {
    const val = parseFloat(editSavingsVal2);
    if (isNaN(val) || val < 0) return;
    setSavings(val);
    await saveData({ savings: val });
    setEditSavingsVal2(""); setShowEditSavings(false);
  };

  const deleteExpense = async (id) => {
    const newExpenses = expenses.filter(e => e.id !== id);
    setExpenses(newExpenses);
    await saveData({ expenses: newExpenses });
  };

  return (
    <View style={styles.trackerCard}>

      {/* ── Header ── */}
      <View style={ft.topRow}>
        <Text style={styles.trackerTitle}>💰 Finance Tracker</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity style={ft.iconBtn} onPress={() => {
            setEditBudgetVal(String(monthlyBudget || ""));
            setShowEditBudget(v => !v);
            setShowCurrencyPicker(false);
          }}>
            <Ionicons name="wallet-outline" size={15} color="#7C3AED" />
          </TouchableOpacity>
          <TouchableOpacity style={ft.currencyBtn} onPress={() => {
            setShowCurrencyPicker(v => !v);
            setShowEditBudget(false);
          }}>
            <Text style={ft.currencyBtnText}>{selectedCur.flag} {selectedCur.code}</Text>
            <Ionicons name="chevron-down" size={12} color="#7C3AED" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Edit budget panel ── */}
      {showEditBudget && (
        <View style={ft.editPanel}>
          <Text style={ft.editPanelTitle}>
            Budget for {now.toLocaleDateString("en", { month: "long", year: "numeric" })}
          </Text>
          <Text style={ft.editLabel}>Monthly income / budget</Text>
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
            <TextInput
              style={[ft.editInput, { flex: 1 }]}
              keyboardType="numeric"
              placeholder={String(monthlyBudget || "e.g. 3000")}
              placeholderTextColor="#bbb"
              value={editBudgetVal}
              onChangeText={setEditBudgetVal}
            />
            <TouchableOpacity style={[ft.editSaveBtn, { paddingHorizontal: 20 }]} onPress={saveBudgetEdit}>
              <Text style={ft.editSaveBtnText}>Save</Text>
            </TouchableOpacity>
          </View>
          <Text style={[ft.editLabel, { color: "#9CA3AF" }]}>
            Update every month when your income changes.
          </Text>
        </View>
      )}

      {/* ── Currency picker ── */}
      {showCurrencyPicker && (
        <View style={ft.currencyDropdown}>
          {CURRENCIES.map(c => (
            <TouchableOpacity
              key={c.code}
              style={[ft.currencyOption, c.code === currency && ft.currencyOptionActive]}
              onPress={() => handleCurrencySelect(c.code)}
            >
              <Text style={ft.currencyOptionText}>{c.flag}  {c.code}  ({c.symbol})</Text>
              {c.code === currency && <Ionicons name="checkmark" size={14} color="#7C3AED" />}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* ── No budget set prompt ── */}
      {monthlyBudget === 0 && (
        <TouchableOpacity
          style={ft.setBudgetPrompt}
          onPress={() => { setEditBudgetVal(""); setShowEditBudget(true); }}
        >
          <Ionicons name="wallet-outline" size={22} color="#7C3AED" />
          <Text style={ft.setBudgetText}>Tap 👛 to set your income for this month</Text>
        </TouchableOpacity>
      )}

      {/* ── Savings goal progress ── */}
      {savingsGoal > 0 && (
        <View style={ft.goalProgressCard}>
          {/* Top row: goal title + saved amount */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={ft.planTitle}>🎯 {currencySymbol} {savingsGoal.toLocaleString()}</Text>
              {/* Deadline row */}
              <TouchableOpacity
                style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 }}
                onPress={() => { setEditDeadlineVal(targetDate); setShowEditDeadline(v => !v); }}
              >
                {targetDate ? (
                  <>
                    <Ionicons name="calendar-outline" size={11} color="#7C3AED" />
                    <Text style={ft.planSub}>{targetDate} · {monthsLeft} mo left</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="calendar-outline" size={11} color="#A78BFA" />
                    <Text style={[ft.planSub, { color: "#A78BFA" }]}>Set deadline</Text>
                  </>
                )}
                <Ionicons name="pencil-outline" size={10} color="#A78BFA" />
              </TouchableOpacity>
            </View>
            {/* Savings amount — tap to edit */}
            <TouchableOpacity
              style={ft.savingsEditTap}
              onPress={() => { setEditSavingsVal2(String(savings)); setShowEditSavings(v => !v); setShowAddSavings(false); }}
            >
              <Text style={ft.planGoalAmt}>{currencySymbol} {savings.toFixed(0)}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                <Text style={ft.planGoalOf}>saved so far</Text>
                <Ionicons name="pencil-outline" size={10} color="#A78BFA" />
              </View>
            </TouchableOpacity>
          </View>

          {/* Edit deadline inline */}
          {showEditDeadline && (
            <View style={[ft.savingsEditBox, { marginBottom: 10 }]}>
              <Text style={ft.editLabel}>Deadline</Text>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                <TextInput
                  style={[ft.editInput, { flex: 1, letterSpacing: 1 }]}
                  placeholder="DD/MM/YYYY"
                  placeholderTextColor="#bbb"
                  value={editDeadlineVal}
                  onChangeText={(text) => {
                    const digits = text.replace(/\D/g, "").slice(0, 8);
                    let formatted = digits;
                    if (digits.length > 4) {
                      formatted = digits.slice(0, 2) + "/" + digits.slice(2, 4) + "/" + digits.slice(4);
                    } else if (digits.length > 2) {
                      formatted = digits.slice(0, 2) + "/" + digits.slice(2);
                    }
                    setEditDeadlineVal(formatted);
                  }}
                  keyboardType="numeric"
                  maxLength={10}
                />
                <TouchableOpacity
                  style={[ft.editSaveBtn, { paddingHorizontal: 16 }]}
                  onPress={async () => {
                    const val = editDeadlineVal.trim();
                    setTargetDate(val);
                    await saveData({ targetDate: val });
                    setShowEditDeadline(false);
                  }}
                >
                  <Text style={ft.editSaveBtnText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Progress bar */}
          <View style={{ marginBottom: 6 }}>
            <View style={ft.goalBarBg}>
              <LinearGradient
                colors={savingsProgress >= 1 ? ["#10B981","#059669"] : ["#A78BFA","#7C3AED"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={[ft.goalBarFill, { width: `${Math.max(savingsProgress * 100, 2)}%` }]}
              />
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 5 }}>
              <Text style={ft.barLabel}>{Math.round(savingsProgress * 100)}% reached</Text>
              <Text style={ft.barLabel}>{currencySymbol} {Math.max(savingsGoal - savings, 0).toLocaleString()} to go</Text>
            </View>
          </View>

          {/* Feasibility banner */}
          {targetDate && plans.length > 0 && (
            plans[plans.length - 1].canReachByDeadline ? (
              <View style={ft.feasibleOk}>
                <Ionicons name="checkmark-circle" size={14} color="#059669" />
                <Text style={ft.feasibleOkText}>Possible to reach by {targetDate} ✓</Text>
              </View>
            ) : (
              <View style={ft.feasibleWarn}>
                <Ionicons name="warning-outline" size={14} color="#B45309" />
                <Text style={ft.feasibleWarnText}>
                  Not reachable by {targetDate} — max {currencySymbol} {Math.round(plans[plans.length - 1].projectedByDeadline)} by then
                </Text>
              </View>
            )
          )}

          {/* Edit exact savings */}
          {showEditSavings && (
            <View style={ft.savingsEditBox}>
              <Text style={ft.editLabel}>Edit total saved amount</Text>
              <Text style={[ft.editLabel, { color: "#9CA3AF", fontWeight: "400", marginBottom: 6 }]}>
                Set the exact amount you have in savings right now.
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  style={[ft.editInput, { flex: 1 }]}
                  keyboardType="numeric"
                  placeholder={`${currencySymbol} ${savings.toFixed(0)}`}
                  placeholderTextColor="#bbb"
                  value={editSavingsVal2}
                  onChangeText={setEditSavingsVal2}
                />
                <TouchableOpacity style={[ft.editSaveBtn, { paddingHorizontal: 16 }]} onPress={setExactSavings}>
                  <Text style={ft.editSaveBtnText}>Set</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Add deposit */}
          {!showEditSavings && (
            <>
              <TouchableOpacity style={ft.addSavingsBtn} onPress={() => { setShowAddSavings(!showAddSavings); setShowEditSavings(false); }}>
                <Ionicons name="add-circle-outline" size={15} color="#6D28D9" />
                <Text style={ft.addSavingsBtnText}>Add deposit</Text>
              </TouchableOpacity>
              {showAddSavings && (
                <View style={[ft.addSavingsForm, { marginTop: 8 }]}>
                  <TextInput
                    style={[ft.editInput, { flex: 1 }]}
                    keyboardType="numeric"
                    placeholder={`Amount (${currencySymbol})`}
                    placeholderTextColor="#bbb"
                    value={addSavingsAmount}
                    onChangeText={setAddSavingsAmount}
                  />
                  <TouchableOpacity style={[ft.editSaveBtn, { paddingHorizontal: 16 }]} onPress={addSavings}>
                    <Text style={ft.editSaveBtnText}>Add</Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </View>
      )}

      {/* ── Choose savings plan ── */}
      {plans.length > 0 && (
        <View style={{ marginBottom: 16 }}>
          <TouchableOpacity
            style={ft.plansToggleBtn}
            onPress={() => setShowPlans(v => !v)}
            activeOpacity={0.8}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={ft.plansToggleIcon}>
                <Ionicons name="podium-outline" size={16} color="#7C3AED" />
              </View>
              <View>
                <Text style={ft.plansToggleTitle}>Savings Plans</Text>
                {selectedPlan && (
                  <Text style={ft.plansToggleSub}>
                    Active: {selectedPlan.charAt(0).toUpperCase() + selectedPlan.slice(1)}
                    {activePlan ? ` · ${currencySymbol} ${activePlan.save}/mo` : ""}
                  </Text>
                )}
                {!selectedPlan && <Text style={ft.plansToggleSub}>Tap to choose a plan</Text>}
              </View>
            </View>
            <Ionicons name={showPlans ? "chevron-up" : "chevron-down"} size={18} color="#7C3AED" />
          </TouchableOpacity>

          {showPlans && (
          <>
          <Text style={[ft.barLabel, { marginBottom: 10 }]}>
            You can save up to {currencySymbol} {Math.round(plans[2]?.save / 0.8)} / month after expenses
          </Text>

          {/* Global warning if even Hard can't meet deadline */}
          {monthsLeft && plans.length > 0 && !plans[2].canReachByDeadline && (
            <View style={ft.deadlineWarning}>
              <Ionicons name="warning-outline" size={18} color="#B45309" />
              <Text style={ft.deadlineWarningText}>
                With your current income and expenses, you can't reach {currencySymbol} {savingsGoal} by {targetDate}.{"\n"}
                The best you can save by then is {currencySymbol} {Math.round(plans[2].projectedByDeadline)} — consider increasing income or reducing expenses.
              </Text>
            </View>
          )}

          {plans.map(plan => {
            const isActive = selectedPlan === plan.key;
            return (
              <TouchableOpacity
                key={plan.key}
                style={[ft.planOptionCard, { borderColor: isActive ? plan.color : "#E5E7EB", backgroundColor: isActive ? plan.bg : "white" }]}
                onPress={() => selectPlan(plan.key)}
                activeOpacity={0.8}
              >
                {/* Left */}
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <Text style={ft.planOptionEmoji}>{plan.emoji}</Text>
                    <Text style={[ft.planOptionLabel, { color: plan.color }]}>{plan.label}</Text>
                    {isActive && (
                      <View style={[ft.activeBadge, { backgroundColor: plan.color }]}>
                        <Text style={ft.activeBadgeText}>Active</Text>
                      </View>
                    )}
                  </View>
                  <Text style={ft.planOptionSave}>
                    Save <Text style={{ fontWeight: "800", color: plan.color }}>{currencySymbol} {plan.save}</Text> / month
                  </Text>
                  <Text style={ft.planOptionDaily}>
                    Daily budget: {currencySymbol} {plan.dailyBudget.toFixed(0)}/day
                  </Text>

                  {/* Deadline projection */}
                  {monthsLeft && (
                    plan.canReachByDeadline ? (
                      <View style={ft.deadlineOk}>
                        <Ionicons name="checkmark-circle" size={12} color="#10B981" />
                        <Text style={ft.deadlineOkText}>
                          {plan.vsDeadline < 0
                            ? `Goal reached ${Math.abs(plan.vsDeadline)} months early!`
                            : plan.vsDeadline === 0
                            ? "Reaches goal exactly on time"
                            : `On time (${plan.vsDeadline}mo delay)`}
                        </Text>
                      </View>
                    ) : (
                      <View style={ft.deadlineMiss}>
                        <Ionicons name="alert-circle" size={12} color="#EF4444" />
                        <Text style={ft.deadlineMissText}>
                          By {targetDate}: {currencySymbol} {Math.round(plan.projectedByDeadline)} · {currencySymbol} {Math.round(plan.shortfall)} short
                        </Text>
                      </View>
                    )
                  )}
                </View>

                {/* Right: months to full goal */}
                <View style={[ft.planTimeline, { backgroundColor: isActive ? `${plan.color}18` : "#F9FAFB" }]}>
                  <Text style={[ft.planMonths, { color: plan.color }]}>{plan.monthsToGoal}</Text>
                  <Text style={ft.planMonthsLabel}>months</Text>
                  <Text style={ft.planReachDate}>{plan.reachDate}</Text>
                </View>
              </TouchableOpacity>
            );
          })}

          {/* Custom option */}
          <TouchableOpacity
            style={[ft.planOptionCard, {
              borderColor: selectedPlan === "custom" ? "#7C3AED" : "#E5E7EB",
              backgroundColor: selectedPlan === "custom" ? "#F5F3FF" : "white",
            }]}
            onPress={() => { setAdjustSaveVal(String(commitThisMonth)); setShowSaveAdjust(v => !v); }}
            activeOpacity={0.8}
          >
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                <Text style={ft.planOptionEmoji}>✏️</Text>
                <Text style={[ft.planOptionLabel, { color: "#7C3AED" }]}>Custom</Text>
                {selectedPlan === "custom" && (
                  <View style={[ft.activeBadge, { backgroundColor: "#7C3AED" }]}>
                    <Text style={ft.activeBadgeText}>Active</Text>
                  </View>
                )}
              </View>
              <Text style={ft.planOptionSave}>Set your own amount</Text>
              {selectedPlan === "custom" && thisMonthSave !== null && (
                <Text style={[ft.planOptionSave, { color: "#7C3AED", fontWeight: "700" }]}>
                  {currencySymbol} {thisMonthSave} / month
                </Text>
              )}
            </View>
            <Ionicons name="chevron-forward" size={18} color="#C4B5FD" />
          </TouchableOpacity>

          {showSaveAdjust && (
            <View style={[ft.editPanel, { marginTop: 8 }]}>
              <Text style={ft.editLabel}>How much will you save this month?</Text>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                <TextInput
                  style={[ft.editInput, { flex: 1 }]}
                  keyboardType="numeric"
                  placeholder={`${currencySymbol} amount`}
                  placeholderTextColor="#bbb"
                  value={adjustSaveVal}
                  onChangeText={setAdjustSaveVal}
                />
                <TouchableOpacity style={[ft.editSaveBtn, { paddingHorizontal: 16 }]} onPress={applyAdjustSave}>
                  <Text style={ft.editSaveBtnText}>Set</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          </>
          )}
        </View>
      )}

      {/* ── Daily allowance hero ── */}
      {monthlyBudget > 0 && (
        <LinearGradient
          colors={!overBudget ? ["#10B981", "#059669"] : ["#EF4444", "#DC2626"]}
          style={ft.dailyCard}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        >
          <Text style={ft.dailyLabel}>
            {!overBudget ? "You can spend today" : "Spending over budget!"}
          </Text>
          <Text style={ft.dailyAmount}>
            {!overBudget
              ? `${currencySymbol} ${dailyAllowance.toFixed(0)}`
              : `- ${currencySymbol} ${Math.abs(budgetRemaining).toFixed(0)}`}
          </Text>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 8, flexWrap: "wrap", justifyContent: "center" }}>
            <Text style={ft.dailyChip}>📅 {remainingDays} days left</Text>
            <Text style={ft.dailyChip}>💸 {currencySymbol} {totalSpent.toFixed(0)} spent</Text>
            {commitThisMonth > 0 && (
              <Text style={ft.dailyChip}>🏦 {currencySymbol} {commitThisMonth.toFixed(0)} for savings</Text>
            )}
          </View>
        </LinearGradient>
      )}

      {/* ── Spending progress bar ── */}
      {spendableBudget > 0 && (
        <View style={{ marginBottom: 16 }}>
          <View style={ft.barBg}>
            <View style={[ft.barFill, {
              width: `${Math.min(spendProgress, 1) * 100}%`,
              backgroundColor: spendProgress > 0.9 ? "#EF4444" : spendProgress > 0.7 ? "#F59E0B" : "#10B981",
            }]} />
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
            <Text style={ft.barLabel}>
              {currencySymbol} {totalSpent.toFixed(0)} of {currencySymbol} {spendableBudget.toFixed(0)} spendable
            </Text>
            <Text style={[ft.barLabel, { color: budgetRemaining >= 0 ? "#10B981" : "#EF4444" }]}>
              {budgetRemaining >= 0 ? `${currencySymbol} ${budgetRemaining.toFixed(0)} left` : "over!"}
            </Text>
          </View>
        </View>
      )}

      {/* ── Add expense button ── */}
      <TouchableOpacity
        style={ft.addExpenseBtn}
        onPress={() => setShowAddExpense(!showAddExpense)}
      >
        <Ionicons name={showAddExpense ? "close-circle-outline" : "add-circle-outline"} size={18} color="#EF4444" />
        <Text style={ft.addExpenseBtnText}>{showAddExpense ? "Cancel" : "Add expense"}</Text>
      </TouchableOpacity>

      {/* ── Add expense form ── */}
      {showAddExpense && (
        <View style={ft.addExpenseForm}>
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
            <TextInput
              style={[ft.editInput, { flex: 1 }]}
              keyboardType="numeric"
              placeholder={`${currencySymbol} amount`}
              placeholderTextColor="#bbb"
              value={expenseAmount}
              onChangeText={setExpenseAmount}
            />
            <TextInput
              style={[ft.editInput, { flex: 2 }]}
              placeholder="Description"
              placeholderTextColor="#bbb"
              value={expenseLabel}
              onChangeText={setExpenseLabel}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {FINANCE_CATEGORIES.map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[ft.catChip, {
                    borderColor: CAT_COLORS[cat],
                    backgroundColor: expenseCategory === cat ? CAT_COLORS[cat] : "white",
                  }]}
                  onPress={() => setExpenseCategory(cat)}
                >
                  <Text style={{ fontSize: 12 }}>{CAT_EMOJIS[cat]}</Text>
                  <Text style={[ft.catChipText, { color: expenseCategory === cat ? "white" : CAT_COLORS[cat] }]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
          <TouchableOpacity style={ft.expenseSaveBtn} onPress={addExpense}>
            <Text style={ft.expenseSaveBtnText}>Add expense</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Expenses grouped by date ── */}
      {monthExpenses.length > 0 && (
        <View style={{ marginTop: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12, gap: 8 }}>
            <Text style={ft.sectionTitle}>{thisMonthName}</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: "#F3F4F6" }} />
            <Text style={[ft.sectionTitle, { color: "#EF4444" }]}>
              - {currencySymbol} {totalSpent.toFixed(0)}
            </Text>
          </View>
          {Object.entries(groupedExpenses).map(([date, items]) => {
            const dayTotal = items.reduce((s, e) => s + e.amount, 0);
            return (
              <View key={date} style={{ marginBottom: 6 }}>
                {/* Date pill */}
                <View style={ft.dateHeaderRow}>
                  <View style={ft.datePill}>
                    <Ionicons name="calendar-outline" size={10} color="#6B7280" />
                    <Text style={ft.dateHeader}>{date}</Text>
                  </View>
                  <View style={{ flex: 1, height: 1, backgroundColor: "#F3F4F6", marginHorizontal: 8 }} />
                  <Text style={ft.dateDayTotal}>- {currencySymbol} {dayTotal.toFixed(0)}</Text>
                </View>

                {/* Expense cards */}
                {items.map(expense => {
                  const catColor = CAT_COLORS[expense.category] || "#6B7280";
                  return (
                    <View key={expense.id} style={ft.expenseCard}>
                      {/* Left color stripe */}
                      <View style={[ft.expenseStripe, { backgroundColor: catColor }]} />
                      {/* Emoji icon */}
                      <View style={[ft.expenseCatBox, { backgroundColor: `${catColor}18` }]}>
                        <Text style={{ fontSize: 22 }}>{CAT_EMOJIS[expense.category] || "📦"}</Text>
                      </View>
                      {/* Info */}
                      <View style={{ flex: 1 }}>
                        <Text style={ft.expenseCardLabel} numberOfLines={1}>
                          {expense.label || expense.category}
                        </Text>
                        <View style={[ft.expenseCatTag, { backgroundColor: `${catColor}15` }]}>
                          <Text style={[ft.expenseCatTagText, { color: catColor }]}>
                            {CAT_EMOJIS[expense.category]} {expense.category}
                          </Text>
                        </View>
                      </View>
                      {/* Amount + delete */}
                      <View style={{ alignItems: "flex-end", gap: 6 }}>
                        <Text style={[ft.expenseCardAmt, { color: catColor }]}>
                          - {currencySymbol} {expense.amount}
                        </Text>
                        <TouchableOpacity onPress={() => deleteExpense(expense.id)}>
                          <Ionicons name="trash-outline" size={13} color="#D1D5DB" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  trackerCard: {
    width: "100%",
    backgroundColor: "white",
    padding: 20,
    borderRadius: 25,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 16,
  },
  trackerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 14,
  },
});

const ft = StyleSheet.create({
  // ── Header row ──
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "#DDD6FE",
    alignItems: "center",
    justifyContent: "center",
  },
  currencyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#F5F3FF",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  currencyBtnText: { fontSize: 13, fontWeight: "700", color: "#7C3AED" },

  // ── Budget edit panel ──
  editPanel: {
    backgroundColor: "#F5F3FF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  editPanelTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#5B21B6",
    marginBottom: 10,
  },
  editRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  editLabel: { fontSize: 11, color: "#7C3AED", fontWeight: "600", marginBottom: 5 },
  editInput: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  editSaveBtn: {
    backgroundColor: "#7C3AED",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  editSaveBtnText: { color: "white", fontWeight: "700", fontSize: 14 },

  // ── Currency dropdown ──
  currencyDropdown: {
    backgroundColor: "white",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EDE9FE",
    marginBottom: 14,
    overflow: "hidden",
    elevation: 4,
  },
  currencyOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F3FF",
  },
  currencyOptionActive: { backgroundColor: "#F5F3FF" },
  currencyOptionText: { fontSize: 14, color: "#374151", fontWeight: "500" },

  // ── Daily hero card ──
  dailyCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
    alignItems: "center",
  },
  dailyLabel: {
    fontSize: 13,
    color: "rgba(255,255,255,0.85)",
    fontWeight: "600",
    marginBottom: 2,
    letterSpacing: 0.3,
  },
  dailyAmount: {
    fontSize: 44,
    fontWeight: "800",
    color: "white",
    marginBottom: 6,
  },
  dailyChip: {
    fontSize: 12,
    color: "rgba(255,255,255,0.9)",
    fontWeight: "600",
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },

  // ── Set budget prompt ──
  setBudgetPrompt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F5F3FF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    borderStyle: "dashed",
  },
  setBudgetText: { fontSize: 14, color: "#7C3AED", fontWeight: "600", flex: 1 },

  // ── Stats row ──
  statsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  statVal: { fontSize: 16, fontWeight: "800", color: "#1F2937" },
  statLbl: { fontSize: 10, color: "#9CA3AF", marginTop: 2, fontWeight: "600" },

  // ── Progress bar ──
  barBg: {
    height: 7,
    backgroundColor: "#F3F4F6",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 5,
  },
  barFill: { height: "100%", borderRadius: 99 },
  barLabel: { fontSize: 11, color: "#9CA3AF" },

  // ── Goal progress card ──
  goalProgressCard: {
    backgroundColor: "#F5F3FF",
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#EDE9FE",
  },
  goalBarBg: {
    height: 12,
    backgroundColor: "#EDE9FE",
    borderRadius: 99,
    overflow: "hidden",
  },
  goalBarFill: {
    height: "100%",
    borderRadius: 99,
  },
  feasibleOk: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#D1FAE5",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 10,
  },
  feasibleOkText: { fontSize: 12, color: "#065F46", fontWeight: "700", flex: 1 },
  feasibleWarn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FEF3C7",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 10,
  },
  feasibleWarnText: { fontSize: 12, color: "#92400E", fontWeight: "600", flex: 1 },

  // ── Plans toggle button ──
  plansToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "white",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    shadowColor: "#7C3AED",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  plansToggleIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#EDE9FE",
    alignItems: "center",
    justifyContent: "center",
  },
  plansToggleTitle: { fontSize: 14, fontWeight: "800", color: "#5B21B6" },
  plansToggleSub:   { fontSize: 11, color: "#7C3AED", marginTop: 1 },

  // ── Plan option cards ──
  planOptionCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 2,
    padding: 14,
    marginBottom: 8,
  },
  planOptionEmoji: { fontSize: 20 },
  planOptionLabel: {
    fontSize: 16,
    fontWeight: "800",
  },
  planOptionSave: {
    fontSize: 13,
    color: "#4B5563",
    marginBottom: 2,
  },
  planOptionDaily: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: "600",
  },
  planTimeline: {
    alignItems: "center",
    borderRadius: 12,
    padding: 10,
    minWidth: 72,
  },
  planMonths: {
    fontSize: 26,
    fontWeight: "900",
    lineHeight: 28,
  },
  planMonthsLabel: {
    fontSize: 10,
    color: "#9CA3AF",
    fontWeight: "700",
    marginBottom: 2,
  },
  planVs: {
    fontSize: 10,
    fontWeight: "700",
    marginBottom: 2,
  },
  planReachDate: {
    fontSize: 9,
    color: "#9CA3AF",
    textAlign: "center",
  },
  activeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  activeBadgeText: { fontSize: 10, color: "white", fontWeight: "700" },

  // Deadline feedback
  deadlineWarning: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: "#FEF3C7",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  deadlineWarningText: { flex: 1, fontSize: 12, color: "#92400E", lineHeight: 18 },
  deadlineOk: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 5,
  },
  deadlineOkText: { fontSize: 11, color: "#10B981", fontWeight: "600" },
  deadlineMiss: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 5,
  },
  deadlineMissText: { fontSize: 11, color: "#EF4444", fontWeight: "600" },

  // ── Savings plan card ──
  planCard: {
    backgroundColor: "#F5F3FF",
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#EDE9FE",
  },
  planTitle: { fontSize: 15, fontWeight: "800", color: "#5B21B6", marginBottom: 2 },
  planSub:   { fontSize: 11, color: "#7C3AED", marginBottom: 2 },
  planNeeded:{ fontSize: 13, fontWeight: "700", color: "#7C3AED" },
  planGoalAmt:{ fontSize: 20, fontWeight: "800", color: "#6D28D9" },
  planGoalOf: { fontSize: 11, color: "#A78BFA" },
  commitRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    backgroundColor: "white",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  commitLabel: { fontSize: 11, color: "#7C3AED", fontWeight: "600" },
  commitAmt:   { fontSize: 16, fontWeight: "800", color: "#5B21B6" },
  adjustBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  adjustBtnText: { fontSize: 12, color: "#7C3AED", fontWeight: "700" },
  savingsEditTap: {
    alignItems: "flex-end",
    padding: 4,
  },
  savingsEditBox: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  addSavingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginTop: 10,
    backgroundColor: "white",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#C4B5FD",
  },
  addSavingsBtnText: { fontSize: 12, color: "#6D28D9", fontWeight: "600" },
  addSavingsForm: { flexDirection: "row", gap: 8, marginTop: 10 },

  // ── Add expense button ──
  addExpenseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    alignSelf: "flex-start",
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  addExpenseBtnText: { fontSize: 13, color: "#EF4444", fontWeight: "600" },

  // ── Add expense form ──
  addExpenseForm: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  catChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  catChipText: { fontSize: 12, fontWeight: "600" },
  expenseSaveBtn: {
    backgroundColor: "#EF4444",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  expenseSaveBtnText: { color: "white", fontWeight: "700", fontSize: 14 },

  // ── Expense cards ──
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6B7280",
    marginBottom: 8,
  },
  dateHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    marginTop: 8,
  },
  datePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F9FAFB",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  dateHeader: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6B7280",
    letterSpacing: 0.3,
  },
  dateDayTotal: {
    fontSize: 12,
    fontWeight: "800",
    color: "#EF4444",
  },
  expenseCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "white",
    borderRadius: 16,
    paddingVertical: 12,
    paddingRight: 14,
    paddingLeft: 0,
    marginBottom: 8,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    overflow: "hidden",
  },
  expenseStripe: {
    width: 4,
    alignSelf: "stretch",
    borderRadius: 2,
    marginRight: 10,
  },
  expenseCatBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  expenseCardLabel: { fontSize: 14, fontWeight: "700", color: "#1F2937", marginBottom: 4 },
  expenseCatTag: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  expenseCatTagText: { fontSize: 10, fontWeight: "700" },
  expenseCardAmt: { fontSize: 15, fontWeight: "800" },
});
