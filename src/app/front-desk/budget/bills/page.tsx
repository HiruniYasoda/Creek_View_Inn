"use client";

import { useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Plus,
  Trash2,
} from "lucide-react";
import CustomSelect from "@/components/CustomSelect";
import { useFrontDesk } from "@/context/FrontDeskContext";
import type { FinancePaymentMethod, RecurringBillRow } from "@/lib/frontDeskFinance";
import styles from "../budget.module.css";

/**
 * Recurring Bills & Fixed Obligations (/front-desk/budget/bills).
 * Tracks monthly utilities, staff payroll, internet, and insurance with one-click Mark Paid.
 */
export default function FrontDeskRecurringBillsPage() {
  const {
    budgetCategories,
    recurringBills,
    createRecurringBill,
    markRecurringBillPaid,
    toggleRecurringBill,
    deleteRecurringBill,
  } = useFrontDesk();

  const todayIso = new Date().toISOString().slice(0, 10);
  const activeCategories = budgetCategories.filter((c) => c.is_active);

  const [title, setTitle] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    activeCategories[1]?.id || activeCategories[0]?.id || ""
  );
  const [vendorPayee, setVendorPayee] = useState("");
  const [defaultAmount, setDefaultAmount] = useState("");
  const [frequency, setFrequency] = useState<"Monthly" | "Quarterly" | "Annual">("Monthly");
  const [nextDueDate, setNextDueDate] = useState(todayIso);
  const [paymentMethod, setPaymentMethod] = useState<FinancePaymentMethod>("Bank Transfer");
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  // Per-row quick Mark Paid amount override
  const [payAmountDraft, setPayAmountDraft] = useState<Record<string, string>>({});

  const chosenCategory =
    activeCategories.find((c) => c.id === selectedCategoryId) || activeCategories[0];

  const handleAddBill = (e: React.FormEvent) => {
    e.preventDefault();
    const dueDay = Number(nextDueDate.slice(8, 10)) || 1;
    const res = createRecurringBill({
      title,
      category_id: chosenCategory?.id || null,
      category_name: chosenCategory?.name || "Utilities",
      vendor_payee: vendorPayee,
      default_amount: Number(defaultAmount) || 0,
      frequency,
      due_day: dueDay,
      next_due_date: nextDueDate,
      payment_method: paymentMethod,
    });

    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
    if (res.ok) {
      setTitle("");
      setVendorPayee("");
      setDefaultAmount("");
    }
  };

  const handleMarkPaid = (bill: RecurringBillRow) => {
    const customStr = payAmountDraft[bill.id];
    const amount =
      customStr !== undefined && customStr.trim() !== ""
        ? Number(customStr)
        : bill.default_amount;
    const res = markRecurringBillPaid(bill.id, amount, bill.payment_method);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  const sortedBills = useMemo(
    () =>
      [...recurringBills].sort((a, b) => a.next_due_date.localeCompare(b.next_due_date)),
    [recurringBills]
  );

  const overdueOrDueToday = sortedBills.filter(
    (b) => b.is_active && b.next_due_date <= todayIso
  );

  const monthlyCommitted = sortedBills
    .filter((b) => b.is_active)
    .reduce((sum, b) => {
      if (b.frequency === "Annual") return sum + Math.round(b.default_amount / 12);
      if (b.frequency === "Quarterly") return sum + Math.round(b.default_amount / 3);
      return sum + b.default_amount;
    }, 0);

  return (
    <div className={styles.wrapper} id="budget-bills-page">
      <div className={styles.topBar}>
        <div>
          <h1 className={styles.pageTitle}>Recurring Bills &amp; Fixed Obligations</h1>
          <p className={styles.pageSubtitle}>
            Schedule monthly salaries, CEB/SLT bills, and annual fleet insurance — click Mark Paid to auto-log expenses.
          </p>
        </div>

        <div className={styles.controlsRow}>
          <span className={styles.pillNeutral}>
            Est. Monthly Fixed Cost: <strong>{monthlyCommitted.toLocaleString()} LKR</strong>
          </span>
          {overdueOrDueToday.length > 0 && (
            <span className={styles.pillRed}>
              {overdueOrDueToday.length} Due / Overdue
            </span>
          )}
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

      {/* Schedule Recurring Obligation Form */}
      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Plus size={18} color="var(--primary-gold)" />
            Add Recurring Bill / Fixed Expense
          </h2>
        </div>

        <form onSubmit={handleAddBill} className={styles.formGrid}>
          <div className={styles.fieldGroup}>
            <label htmlFor="bill-title" className="form-label">Bill Title</label>
            <input
              id="bill-title"
              type="text"
              placeholder="e.g., SLT Fiber Internet, Staff Payroll"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={styles.inputControl}
              required
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="bill-category" className="form-label">Budget Category</label>
            <CustomSelect
              compact
              id="bill-category"
              value={chosenCategory?.id || ""}
              onChange={setSelectedCategoryId}
              options={activeCategories.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="bill-vendor" className="form-label">Vendor / Payee</label>
            <input
              id="bill-vendor"
              type="text"
              placeholder="e.g., Ceylon Electricity Board"
              value={vendorPayee}
              onChange={(e) => setVendorPayee(e.target.value)}
              className={styles.inputControl}
              required
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="bill-amount" className="form-label">Expected Amount (LKR)</label>
            <input
              id="bill-amount"
              type="number"
              min={0}
              step={100}
              placeholder="e.g., 18500"
              value={defaultAmount}
              onChange={(e) => setDefaultAmount(e.target.value)}
              className={styles.inputControl}
              required
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="bill-frequency" className="form-label">Frequency</label>
            <CustomSelect
              compact
              id="bill-frequency"
              value={frequency}
              onChange={(v) => setFrequency(v as "Monthly" | "Quarterly" | "Annual")}
              options={[
                { value: "Monthly", label: "Monthly" },
                { value: "Quarterly", label: "Quarterly (3 Mo)" },
                { value: "Annual", label: "Annual (12 Mo)" },
              ]}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="bill-due-date" className="form-label">Next Due Date</label>
            <input
              id="bill-due-date"
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className={styles.inputControl}
              required
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="bill-method" className="form-label">Default Payment Method</label>
            <CustomSelect
              compact
              id="bill-method"
              value={paymentMethod}
              onChange={(v) => setPaymentMethod(v as FinancePaymentMethod)}
              options={[
                { value: "Bank Transfer", label: "Bank Transfer" },
                { value: "Cash", label: "Cash" },
                { value: "Card", label: "Card" },
              ]}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ height: "39px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.35rem" }}
            id="bill-submit-btn"
          >
            <Plus size={15} /> Schedule Bill
          </button>
        </form>
      </section>

      {/* Scheduled Bills Table */}
      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <CalendarClock size={18} color="var(--primary-gold)" />
            Scheduled Obligations ({sortedBills.length})
          </h2>
        </div>

        {sortedBills.length === 0 ? (
          <div className={styles.emptyNotice}>
            No recurring bills added yet. Add monthly electricity, internet, rent, or salaries above.
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Bill &amp; Category</th>
                  <th>Vendor / Payee</th>
                  <th>Cycle &amp; Next Due</th>
                  <th>Amount (Editable Before Pay)</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedBills.map((bill) => {
                  const isOverdue = bill.is_active && bill.next_due_date < todayIso;
                  const isDueToday = bill.is_active && bill.next_due_date === todayIso;
                  const amountVal = payAmountDraft[bill.id] ?? String(bill.default_amount);

                  return (
                    <tr key={bill.id} style={{ opacity: bill.is_active ? 1 : 0.6 }}>
                      <td>
                        <strong>{bill.title}</strong>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                          {bill.category_name} · {bill.payment_method}
                        </div>
                      </td>
                      <td>{bill.vendor_payee}</td>
                      <td>
                        <div style={{ fontWeight: 700 }}>{bill.next_due_date}</div>
                        <div style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
                          {bill.frequency}
                          {bill.last_paid_at ? ` · Last paid ${bill.last_paid_at.slice(0, 10)}` : ""}
                        </div>
                      </td>
                      <td>
                        <input
                          type="number"
                          min={1}
                          value={amountVal}
                          onChange={(e) =>
                            setPayAmountDraft((prev) => ({
                              ...prev,
                              [bill.id]: e.target.value,
                            }))
                          }
                          className={styles.inputControl}
                          style={{ width: "120px", padding: "0.35rem 0.55rem", fontWeight: 700 }}
                          aria-label={`Amount to pay for ${bill.title}`}
                        />
                      </td>
                      <td>
                        {!bill.is_active ? (
                          <span className={styles.pillNeutral}>Paused</span>
                        ) : isOverdue ? (
                          <span className={styles.pillRed}>Overdue</span>
                        ) : isDueToday ? (
                          <span className={styles.pillAmber}>Due Today</span>
                        ) : (
                          <span className={styles.pillGreen}>Scheduled</span>
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div style={{ display: "inline-flex", gap: "0.4rem", alignItems: "center" }}>
                          <button
                            type="button"
                            disabled={!bill.is_active}
                            onClick={() => handleMarkPaid(bill)}
                            className="btn btn-success"
                            style={{ padding: "0.38rem 0.75rem", fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                          >
                            <CheckCircle2 size={13} /> Mark Paid
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const res = toggleRecurringBill(bill.id);
                              setFeedbackIsError(!res.ok);
                              setFeedbackMsg(res.message);
                            }}
                            className="btn btn-secondary"
                            style={{ padding: "0.38rem 0.55rem", fontSize: "0.78rem" }}
                            title={bill.is_active ? "Pause schedule" : "Resume schedule"}
                          >
                            {bill.is_active ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const res = deleteRecurringBill(bill.id);
                              setFeedbackIsError(!res.ok);
                              setFeedbackMsg(res.message);
                            }}
                            className={styles.removeIconBtn}
                            title="Delete recurring bill"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
