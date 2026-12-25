"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, PieChart, Plus } from "lucide-react";
import CustomSelect from "@/components/CustomSelect";
import { useFrontDesk } from "@/context/FrontDeskContext";
import { computeBudgetProgress } from "@/lib/frontDeskFinance";
import styles from "../budget.module.css";

/**
 * Category Budgets & Overspend Threshold Alerts (/front-desk/budget/limits).
 * Shows monthly caps vs spent per category with Green (<75%), Amber (75-99%), Red (100%+) bars.
 */
export default function FrontDeskBudgetLimitsPage() {
  const {
    budgetCategories,
    hotelExpenses,
    updateBudgetCategoryLimit,
    createBudgetCategory,
  } = useFrontDesk();

  const currentMonth = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [limitDraftById, setLimitDraftById] = useState<Record<string, string>>({});
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newLimit, setNewLimit] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  const monthOptions = useMemo(() => {
    const now = new Date();
    const list: { value: string; label: string }[] = [];
    for (let i = 0; i < 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      list.push({
        value: d.toISOString().slice(0, 7),
        label: d.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      });
    }
    return list;
  }, []);

  const progress = useMemo(
    () => computeBudgetProgress(budgetCategories, hotelExpenses, selectedMonth),
    [budgetCategories, hotelExpenses, selectedMonth]
  );

  const handleSaveCap = (id: string, currentLimit: number) => {
    const draftVal = limitDraftById[id];
    const nextCap = draftVal !== undefined ? Number(draftVal) : currentLimit;
    const res = updateBudgetCategoryLimit(id, nextCap);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createBudgetCategory({
      name: newName,
      description: newDesc,
      monthly_limit: Number(newLimit) || 0,
    });
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
    if (res.ok) {
      setNewName("");
      setNewDesc("");
      setNewLimit("");
    }
  };

  const overallPercent =
    progress.totalBudgeted > 0
      ? Math.round((progress.totalSpent / progress.totalBudgeted) * 100)
      : 0;

  return (
    <div className={styles.wrapper} id="budget-limits-page">
      <div className={styles.topBar}>
        <div>
          <h1 className={styles.pageTitle}>Category Budgets &amp; Threshold Alerts</h1>
          <p className={styles.pageSubtitle}>
            Set monthly spending limits per category with automatic Green (&lt;75%), Amber (75–99%), and Red (100%+) warnings.
          </p>
        </div>

        <div style={{ width: "210px" }}>
          <CustomSelect
            compact
            id="budget-limits-month"
            value={selectedMonth}
            onChange={setSelectedMonth}
            options={monthOptions}
          />
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`${styles.feedbackBanner} ${feedbackIsError ? styles.feedbackError : ""}`}
          role="status"
        >
          <span>{feedbackMsg}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg("")}
            style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 700, color: "inherit" }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Summary KPI Row */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}><span>Total Monthly Cap</span></div>
          <div className={styles.kpiValue}>{progress.totalBudgeted.toLocaleString()} LKR</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}><span>Spent ({selectedMonth})</span></div>
          <div className={styles.kpiValue} style={{ color: "var(--primary-gold)" }}>
            {progress.totalSpent.toLocaleString()} LKR
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}><span>Overall Budget Usage</span></div>
          <div
            className={styles.kpiValue}
            style={{
              color:
                overallPercent >= 100
                  ? "#dc2626"
                  : overallPercent >= 75
                  ? "#d97706"
                  : "#16a34a",
            }}
          >
            {overallPercent}%
          </div>
        </div>
      </div>

      {/* Category Progress Cards */}
      <div className={styles.twoColGrid}>
        {progress.items.map(({ category, spent, limit, remaining, percentUsed, alertLevel }) => {
          const fillColor =
            alertLevel === "over"
              ? "#dc2626"
              : alertLevel === "warning"
              ? "#d97706"
              : "#16a34a";
          const draftStr = limitDraftById[category.id] ?? String(limit);

          return (
            <article key={category.id} className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle} style={{ fontSize: "0.98rem" }}>
                    <PieChart size={16} color="var(--primary-gold)" />
                    {category.name}
                  </h2>
                  {category.description && (
                    <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                      {category.description}
                    </div>
                  )}
                </div>

                {alertLevel === "over" ? (
                  <span className={styles.pillRed}>
                    <AlertTriangle size={12} /> Over Budget ({percentUsed}%)
                  </span>
                ) : alertLevel === "warning" ? (
                  <span className={styles.pillAmber}>
                    <AlertTriangle size={12} /> Warning ({percentUsed}%)
                  </span>
                ) : (
                  <span className={styles.pillGreen}>
                    <CheckCircle2 size={12} /> On Track ({percentUsed}%)
                  </span>
                )}
              </div>

              <div className={styles.progressTrack}>
                <div
                  className={styles.progressFill}
                  style={{
                    width: `${Math.min(100, Math.max(0, percentUsed))}%`,
                    backgroundColor: fillColor,
                  }}
                />
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "0.84rem",
                  color: "var(--text-secondary)",
                }}
              >
                <span>
                  Spent: <strong style={{ color: fillColor }}>{spent.toLocaleString()} LKR</strong>
                </span>
                <span>
                  {remaining >= 0 ? "Remaining: " : "Over Cap by: "}
                  <strong style={{ color: remaining >= 0 ? "var(--text-primary)" : "#dc2626" }}>
                    {Math.abs(remaining).toLocaleString()} LKR
                  </strong>
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", paddingTop: "0.35rem" }}>
                <label
                  htmlFor={`cap-input-${category.id}`}
                  style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-muted)", whiteSpace: "nowrap" }}
                >
                  Monthly Cap (LKR):
                </label>
                <input
                  id={`cap-input-${category.id}`}
                  type="number"
                  min={0}
                  step={500}
                  value={draftStr}
                  onChange={(e) =>
                    setLimitDraftById((prev) => ({
                      ...prev,
                      [category.id]: e.target.value,
                    }))
                  }
                  className={styles.inputControl}
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  onClick={() => handleSaveCap(category.id, limit)}
                  className="btn btn-secondary"
                  style={{ padding: "0.45rem 0.8rem", fontSize: "0.8rem", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                >
                  <Check size={14} /> Save
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Add Custom Budget Category */}
      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Plus size={18} color="var(--primary-gold)" />
            Add Custom Expense Category
          </h2>
        </div>

        <form onSubmit={handleCreateCategory} className={styles.formGrid}>
          <div className={styles.fieldGroup}>
            <label htmlFor="new-cat-name" className="form-label">Category Name</label>
            <input
              id="new-cat-name"
              type="text"
              placeholder="e.g., Garden & Landscaping"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className={styles.inputControl}
              required
            />
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="new-cat-desc" className="form-label">Description (Optional)</label>
            <input
              id="new-cat-desc"
              type="text"
              placeholder="Short scope..."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className={styles.inputControl}
            />
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="new-cat-limit" className="form-label">Monthly Limit (LKR)</label>
            <input
              id="new-cat-limit"
              type="number"
              min={0}
              step={500}
              placeholder="20000"
              value={newLimit}
              onChange={(e) => setNewLimit(e.target.value)}
              className={styles.inputControl}
              required
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ height: "39px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.35rem" }}
          >
            <Plus size={15} /> Create Category
          </button>
        </form>
      </section>
    </div>
  );
}
