"use client";

import { useMemo, useState } from "react";
import { Plus, Receipt, Search, Trash2 } from "lucide-react";
import CustomSelect from "@/components/CustomSelect";
import { useFrontDesk } from "@/context/FrontDeskContext";
import type { FinancePaymentMethod } from "@/lib/frontDeskFinance";
import styles from "../budget.module.css";

/**
 * Hotel Expenses Ledger (/front-desk/budget/expenses).
 * Log daily outflows across hotel categories (Kitchen, Utilities, Payroll, Fleet, Housekeeping, Other).
 */
export default function FrontDeskExpensesPage() {
  const { budgetCategories, hotelExpenses, recordExpense, deleteExpense } = useFrontDesk();

  const todayIso = new Date().toISOString().slice(0, 10);
  const [expenseDate, setExpenseDate] = useState(todayIso);
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    budgetCategories[0]?.id || "cat-kitchen"
  );
  const [vendorPayee, setVendorPayee] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<FinancePaymentMethod>("Cash");
  const [fundSource, setFundSource] = useState<"petty_cash" | "direct_payment">("petty_cash");
  const [receiptRef, setReceiptRef] = useState("");
  const [note, setNote] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  // Filters
  const [filterMonth, setFilterMonth] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [searchVendor, setSearchVendor] = useState("");

  const activeCategories = budgetCategories.filter((c) => c.is_active);
  const chosenCategory =
    activeCategories.find((c) => c.id === selectedCategoryId) || activeCategories[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordExpense({
      expense_date: expenseDate,
      category_id: chosenCategory?.id || null,
      category_name: chosenCategory?.name || "Taxes, Marketing & Other",
      vendor_payee: vendorPayee,
      amount: Number(amountInput),
      payment_method: paymentMethod,
      source: fundSource,
      receipt_ref: receiptRef,
      note,
    });

    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
    if (res.ok) {
      setVendorPayee("");
      setAmountInput("");
      setReceiptRef("");
      setNote("");
    }
  };

  const monthChoices = useMemo(() => {
    const months = new Set<string>(hotelExpenses.map((e) => e.expense_date.slice(0, 7)));
    months.add(todayIso.slice(0, 7));
    return [
      { value: "all", label: "All Months" },
      ...Array.from(months)
        .sort()
        .reverse()
        .map((m) => ({ value: m, label: m })),
    ];
  }, [hotelExpenses, todayIso]);

  const displayedExpenses = useMemo(() => {
    const q = searchVendor.trim().toLowerCase();
    return hotelExpenses.filter((exp) => {
      if (filterMonth !== "all" && !exp.expense_date.startsWith(filterMonth)) return false;
      if (filterCategory !== "all" && exp.category_name !== filterCategory) return false;
      if (
        q &&
        !exp.vendor_payee.toLowerCase().includes(q) &&
        !(exp.note || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [hotelExpenses, filterMonth, filterCategory, searchVendor]);

  const filteredTotal = displayedExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);

  return (
    <div className={styles.wrapper} id="budget-expenses-page">
      <div className={styles.topBar}>
        <div>
          <h1 className={styles.pageTitle}>Expenses Ledger</h1>
          <p className={styles.pageSubtitle}>
            Record Kitchen supplies, CEB/water bills, staff salaries, vehicle fuel, and housekeeping purchases.
          </p>
        </div>

        <span className={styles.pillNeutral} style={{ fontSize: "0.86rem", padding: "0.4rem 0.9rem" }}>
          Filtered Outflow: <strong style={{ color: "#dc2626" }}>{filteredTotal.toLocaleString()} LKR</strong>
        </span>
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

      {/* Record New Expense Form */}
      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Plus size={18} color="var(--primary-gold)" />
            Log New Hotel Expense
          </h2>
        </div>

        <form onSubmit={handleSubmit} className={styles.formGrid}>
          <div className={styles.fieldGroup}>
            <label htmlFor="exp-date" className="form-label">Expense Date</label>
            <input
              id="exp-date"
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="exp-category" className="form-label">Hotel Category</label>
            <CustomSelect
              compact
              id="exp-category"
              value={chosenCategory?.id || ""}
              onChange={setSelectedCategoryId}
              options={activeCategories.map((c) => ({
                value: c.id,
                label: c.name,
              }))}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="exp-vendor" className="form-label">Vendor / Payee</label>
            <input
              id="exp-vendor"
              type="text"
              placeholder="e.g., Keells, CEB, IOC Fuel..."
              value={vendorPayee}
              onChange={(e) => setVendorPayee(e.target.value)}
              className={styles.inputControl}
              required
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="exp-amount" className="form-label">Amount (LKR)</label>
            <input
              id="exp-amount"
              type="number"
              min={1}
              step="any"
              placeholder="e.g., 4500"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className={styles.inputControl}
              required
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="exp-method" className="form-label">Payment Method</label>
            <CustomSelect
              compact
              id="exp-method"
              value={paymentMethod}
              onChange={(val) => {
                const m = val as FinancePaymentMethod;
                setPaymentMethod(m);
                if (m !== "Cash") setFundSource("direct_payment");
              }}
              options={[
                { value: "Cash", label: "Cash" },
                { value: "Card", label: "Card" },
                { value: "Bank Transfer", label: "Bank Transfer" },
              ]}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="exp-source" className="form-label">Payment Drawer / Account</label>
            <CustomSelect
              compact
              id="exp-source"
              value={fundSource}
              onChange={(val) => setFundSource(val as "petty_cash" | "direct_payment")}
              options={[
                { value: "petty_cash", label: "Front Desk Petty Cash" },
                { value: "direct_payment", label: "Hotel Bank / Direct Pay" },
              ]}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="exp-receipt" className="form-label">Receipt Ref / Bill URL (Optional)</label>
            <input
              id="exp-receipt"
              type="text"
              placeholder="Invoice # or drive link..."
              value={receiptRef}
              onChange={(e) => setReceiptRef(e.target.value)}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="exp-note" className="form-label">Note (Optional)</label>
            <input
              id="exp-note"
              type="text"
              placeholder="Short description..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={styles.inputControl}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ height: "39px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.4rem" }}
            id="exp-submit-btn"
          >
            <Plus size={15} /> Record Expense
          </button>
        </form>
      </section>

      {/* Filter & Expenses Table */}
      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Receipt size={18} color="var(--primary-gold)" />
            Recorded Outflows ({displayedExpenses.length})
          </h2>

          <div className={styles.controlsRow}>
            <div style={{ position: "relative" }}>
              <Search
                size={14}
                style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }}
              />
              <input
                type="text"
                placeholder="Search vendor or note..."
                value={searchVendor}
                onChange={(e) => setSearchVendor(e.target.value)}
                className={styles.inputControl}
                style={{ paddingLeft: "2rem", width: "190px" }}
              />
            </div>

            <div style={{ width: "155px" }}>
              <CustomSelect
                compact
                value={filterMonth}
                onChange={setFilterMonth}
                options={monthChoices}
              />
            </div>

            <div style={{ width: "210px" }}>
              <CustomSelect
                compact
                value={filterCategory}
                onChange={setFilterCategory}
                options={[
                  { value: "all", label: "All Categories" },
                  ...activeCategories.map((c) => ({ value: c.name, label: c.name })),
                ]}
              />
            </div>
          </div>
        </div>

        {displayedExpenses.length === 0 ? (
          <div className={styles.emptyNotice}>
            No expense vouchers recorded for the active filter.
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Vendor / Payee</th>
                  <th>Method &amp; Source</th>
                  <th>Note / Receipt</th>
                  <th>Amount</th>
                  <th>Remove</th>
                </tr>
              </thead>
              <tbody>
                {displayedExpenses.map((exp) => (
                  <tr key={exp.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{exp.expense_date}</td>
                    <td><strong>{exp.category_name}</strong></td>
                    <td>{exp.vendor_payee}</td>
                    <td>
                      <span className={styles.pillNeutral}>{exp.payment_method}</span>{" "}
                      <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
                        {exp.source === "petty_cash" ? "Petty Cash" : "Direct"}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                      {[exp.note, exp.receipt_ref ? `Ref: ${exp.receipt_ref}` : ""].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td style={{ fontWeight: 700, color: "#dc2626", whiteSpace: "nowrap" }}>
                      − {Number(exp.amount).toLocaleString()} LKR
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => {
                          const res = deleteExpense(exp.id);
                          setFeedbackIsError(!res.ok);
                          setFeedbackMsg(res.message);
                        }}
                        className={styles.removeIconBtn}
                        aria-label={`Delete expense for ${exp.vendor_payee}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
