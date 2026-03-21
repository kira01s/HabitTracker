// ─────────────────────────────────────────────────────────────
// financeCalculations.js
// Utilities for the Finance habit tracker
// Aligned with FinanceTracker in habitDetails.js
// ─────────────────────────────────────────────────────────────

/**
 * Filter expenses to only those in the current calendar month.
 * Matches the logic in FinanceTracker → monthExpenses.
 *
 * @param {Array} expenses  - Array of expense objects { id, amount, label, category, date }
 * @returns {Array}
 */
export function getMonthExpenses(expenses = []) {
  const now = new Date();
  return expenses.filter((e) => {
    const d = new Date(e.date);
    return (
      d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    );
  });
}

/**
 * Sum the amounts of a list of expenses.
 *
 * @param {Array} expenses
 * @returns {number}
 */
export function getTotalSpent(expenses = []) {
  return expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
}

/**
 * How much of the monthly budget is left (can be negative = over budget).
 *
 * @param {number} monthlyBudget
 * @param {number} totalSpent
 * @returns {number}
 */
export function getRemaining(monthlyBudget, totalSpent) {
  return monthlyBudget - totalSpent;
}

/**
 * Budget progress as a 0–1 ratio (capped at 1).
 * Matches: Math.min(totalSpent / monthlyBudget, 1)
 *
 * @param {number} monthlyBudget
 * @param {number} totalSpent
 * @returns {number}
 */
export function getBudgetProgress(monthlyBudget, totalSpent) {
  if (!monthlyBudget || monthlyBudget <= 0) return 0;
  return Math.min(totalSpent / monthlyBudget, 1);
}

/**
 * Savings progress toward the savings goal as a 0–1 ratio (capped at 1).
 *
 * @param {number} savingsGoal
 * @param {number} currentSavings
 * @returns {number}
 */
export function getSavingsProgress(savingsGoal, currentSavings) {
  if (!savingsGoal || savingsGoal <= 0) return 0;
  return Math.min(currentSavings / savingsGoal, 1);
}

/**
 * How much can be saved per month = budget minus what was actually spent.
 * Used for the "months to goal" projection.
 *
 * @param {number} monthlyBudget
 * @param {number} totalSpent  - spent this month
 * @returns {number}
 */
export function getMonthlySavingsCapacity(monthlyBudget, totalSpent) {
  if (!monthlyBudget || monthlyBudget <= 0) return 0;
  return Math.max(monthlyBudget - totalSpent, 0);
}

/**
 * Estimate how many months until the savings goal is reached.
 * Returns null if not enough data to compute.
 * Matches: Math.ceil((savingsGoal - savings) / monthlyCanSave)
 *
 * @param {number} savingsGoal
 * @param {number} currentSavings
 * @param {number} monthlyCanSave  - from getMonthlySavingsCapacity()
 * @returns {number|null}
 */
export function getMonthsToGoal(savingsGoal, currentSavings, monthlyCanSave) {
  if (!savingsGoal || savingsGoal <= 0) return null;
  if (!monthlyCanSave || monthlyCanSave <= 0) return null;
  const remaining = savingsGoal - currentSavings;
  if (remaining <= 0) return 0; // goal already reached
  return Math.ceil(remaining / monthlyCanSave);
}

/**
 * Group expenses by category and return totals per category.
 * Useful for a breakdown chart or summary.
 *
 * @param {Array} expenses
 * @returns {Object}  e.g. { Food: 120, Transport: 45, ... }
 */
export function getExpensesByCategory(expenses = []) {
  return expenses.reduce((acc, e) => {
    const cat = e.category || "Other";
    acc[cat] = (acc[cat] || 0) + (e.amount || 0);
    return acc;
  }, {});
}

/**
 * Convenience: run all calculations at once and return a single summary object.
 * Mirrors exactly the derived values computed inside FinanceTracker.
 *
 * @param {object} params
 * @param {Array}  params.expenses        - all stored expenses
 * @param {number} params.savings         - current savings amount
 * @param {number} params.monthlyBudget   - from habit.params.monthlyBudget
 * @param {number} params.savingsGoal     - from habit.params.savingsGoal
 * @returns {object}
 */
export function getFinanceSummary({
  expenses = [],
  savings = 0,
  monthlyBudget = 0,
  savingsGoal = 0,
}) {
  const monthExpenses = getMonthExpenses(expenses);
  const totalSpent = getTotalSpent(monthExpenses);
  const remaining = getRemaining(monthlyBudget, totalSpent);
  const budgetProgress = getBudgetProgress(monthlyBudget, totalSpent);
  const savingsProgress = getSavingsProgress(savingsGoal, savings);
  const monthlyCanSave = getMonthlySavingsCapacity(monthlyBudget, totalSpent);
  const monthsToGoal = getMonthsToGoal(savingsGoal, savings, monthlyCanSave);
  const byCategory = getExpensesByCategory(monthExpenses);

  return {
    monthExpenses, // filtered expense array
    totalSpent, // number
    remaining, // number (negative = over budget)
    budgetProgress, // 0–1
    savingsProgress, // 0–1
    monthlyCanSave, // number
    monthsToGoal, // number | null
    byCategory, // { Food: 120, ... }
  };
}
