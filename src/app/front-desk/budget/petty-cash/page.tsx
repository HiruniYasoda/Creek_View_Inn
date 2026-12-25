"use client";

import { useMemo, useState } from "react";
import { Banknote, CheckCircle2, Lock, Unlock, Wallet } from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import { computeRevenueAndReceivables } from "@/lib/frontDeskFinance";
import styles from "../budget.module.css";

/**
 * Daily Petty Cash & Shift Cash Reconciliation (/front-desk/budget/petty-cash).
 * Tracks Opening Float + Cash Collected - Cash Petty Expenses Paid = Expected Cash vs Counted Cash.
 */
export default function FrontDeskPettyCashPage() {
  const {
    orders,
    vehicleRequests,
    rooms,
    hotelExpenses,
    pettyCashShifts,
    openPettyCashShift,
    closePettyCashShift,
  } = useFrontDesk();

  const todayIso = new Date().toISOString().slice(0, 10);
  const [shiftDate, setShiftDate] = useState(todayIso);
  const [openingFloatInput, setOpeningFloatInput] = useState("10000");
  const [actualCountedInput, setActualCountedInput] = useState("");
  const [shiftNotes, setShiftNotes] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  const openShift = useMemo(
    () => pettyCashShifts.find((s) => s.status === "open") || null,
    [pettyCashShifts]
  );
  const closedShifts = useMemo(
    () => pettyCashShifts.filter((s) => s.status === "closed"),
    [pettyCashShifts]
  );

  // Calculate cash collected & petty cash expenses matching the open shift's date (or today)
  const activeDate = openShift?.shift_date || todayIso;

  const liveCashInForDate = useMemo(() => {
    const rev = computeRevenueAndReceivables(orders, vehicleRequests, rooms, "all");
    return rev.recentPayments
      .filter((p) => p.channel === "Cash" && p.paidAt.slice(0, 10) === activeDate)
      .reduce((sum, p) => sum + p.amount, 0);
  }, [orders, vehicleRequests, rooms, activeDate]);

  const livePettyExpensesForDate = useMemo(
    () =>
      hotelExpenses
        .filter(
          (e) =>
            e.expense_date === activeDate &&
            (e.source === "petty_cash" || e.payment_method === "Cash")
        )
        .reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [hotelExpenses, activeDate]
  );

  const expectedCashInDrawer =
    (openShift?.opening_float ?? 0) + liveCashInForDate - livePettyExpensesForDate;

  const countedNumeric =
    actualCountedInput.trim() !== "" && Number.isFinite(Number(actualCountedInput))
      ? Math.max(0, Math.round(Number(actualCountedInput)))
      : expectedCashInDrawer;
  const liveVariance = countedNumeric - expectedCashInDrawer;

  const handleOpenShift = (e: React.FormEvent) => {
    e.preventDefault();
    const res = openPettyCashShift(Number(openingFloatInput) || 0, shiftDate);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  const handleCloseShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!openShift) return;
    const res = closePettyCashShift({
      id: openShift.id,
      cash_collected: liveCashInForDate,
      cash_expenses: livePettyExpensesForDate,
      actual_counted_cash: countedNumeric,
      notes: shiftNotes,
    });
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
    if (res.ok) {
      setActualCountedInput("");
      setShiftNotes("");
    }
  };

  return (
    <div className={styles.wrapper} id="budget-petty-cash-page">
      <div className={styles.topBar}>
        <div>
          <h1 className={styles.pageTitle}>Petty Cash &amp; Shift Cash Reconciliation</h1>
          <p className={styles.pageSubtitle}>
            Verify reception cash drawer balance: Opening Float + Cash Collected − Petty Cash Outflows.
          </p>
        </div>

        <span className={openShift ? styles.pillGreen : styles.pillNeutral} style={{ fontSize: "0.84rem", padding: "0.38rem 0.85rem" }}>
          {openShift ? `Shift Open (${openShift.shift_date})` : "No Shift Open"}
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

      {!openShift ? (
        <section className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Unlock size={18} color="var(--primary-gold)" />
              Open Daily Cash Drawer Shift
            </h2>
          </div>

          <form onSubmit={handleOpenShift} className={styles.formGrid}>
            <div className={styles.fieldGroup}>
              <label htmlFor="shift-date" className="form-label">Shift Date</label>
              <input
                id="shift-date"
                type="date"
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
                className={styles.inputControl}
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="opening-float" className="form-label">Opening Cash Float (LKR)</label>
              <input
                id="opening-float"
                type="number"
                min={0}
                step={500}
                value={openingFloatInput}
                onChange={(e) => setOpeningFloatInput(e.target.value)}
                className={styles.inputControl}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ height: "39px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.4rem" }}
              id="open-shift-btn"
            >
              <Unlock size={15} /> Start Cash Shift
            </button>
          </form>
        </section>
      ) : (
        <div className={styles.twoColGrid}>
          {/* Live Cash Drawer Formula */}
          <section className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <Banknote size={18} color="var(--primary-gold)" />
                Live Drawer Balance ({openShift.shift_date})
              </h2>
              <span className={styles.pillGreen}>Active Shift</span>
            </div>

            <div className={styles.ledgerList}>
              <div className={styles.ledgerRow}>
                <span>Opening Cash Float</span>
                <strong>{openShift.opening_float.toLocaleString()} LKR</strong>
              </div>
              <div className={styles.ledgerRow}>
                <span style={{ color: "#16a34a" }}>+ Cash Collected Today (Bookings &amp; Vehicles)</span>
                <strong style={{ color: "#16a34a" }}>
                  + {liveCashInForDate.toLocaleString()} LKR
                </strong>
              </div>
              <div className={styles.ledgerRow}>
                <span style={{ color: "#dc2626" }}>− Cash / Petty Cash Expenses Paid</span>
                <strong style={{ color: "#dc2626" }}>
                  − {livePettyExpensesForDate.toLocaleString()} LKR
                </strong>
              </div>
              <div
                className={styles.ledgerRow}
                style={{
                  borderColor: "var(--primary-gold-border)",
                  backgroundColor: "var(--primary-gold-light)",
                  fontSize: "0.98rem",
                }}
              >
                <strong>= Expected Cash in Drawer</strong>
                <strong style={{ color: "var(--primary-gold-hover)", fontSize: "1.1rem" }}>
                  {expectedCashInDrawer.toLocaleString()} LKR
                </strong>
              </div>
            </div>
          </section>

          {/* Counted Cash Close Form */}
          <section className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <Lock size={18} color="var(--primary-gold)" />
                Close &amp; Reconcile Shift
              </h2>
            </div>

            <form onSubmit={handleCloseShift} style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              <div className={styles.fieldGroup}>
                <label htmlFor="actual-counted-cash" className="form-label">
                  Actual Physical Cash Counted (LKR)
                </label>
                <input
                  id="actual-counted-cash"
                  type="number"
                  min={0}
                  step={50}
                  placeholder={String(expectedCashInDrawer)}
                  value={actualCountedInput}
                  onChange={(e) => setActualCountedInput(e.target.value)}
                  className={styles.inputControl}
                />
              </div>

              <div className={styles.ledgerRow}>
                <span>Live Drawer Variance (Counted − Expected)</span>
                <strong
                  style={{
                    color:
                      liveVariance === 0
                        ? "#16a34a"
                        : liveVariance < 0
                        ? "#dc2626"
                        : "#d97706",
                  }}
                >
                  {liveVariance === 0
                    ? "Exact Match (0 LKR)"
                    : `${liveVariance > 0 ? "+" : ""}${liveVariance.toLocaleString()} LKR`}
                </strong>
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="shift-close-notes" className="form-label">Handover Note (Optional)</label>
                <input
                  id="shift-close-notes"
                  type="text"
                  placeholder="e.g., Dropped excess cash in safe..."
                  value={shiftNotes}
                  onChange={(e) => setShiftNotes(e.target.value)}
                  className={styles.inputControl}
                />
              </div>

              <button
                type="submit"
                className="btn btn-success"
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.4rem" }}
                id="close-shift-btn"
              >
                <CheckCircle2 size={15} /> Close Cash Shift &amp; Lock Audit
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Closed Shift Reconciliation Audit History */}
      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Wallet size={18} color="var(--primary-gold)" />
            Shift Handover History ({closedShifts.length})
          </h2>
        </div>

        {closedShifts.length === 0 ? (
          <div className={styles.emptyNotice}>
            No closed cash shifts recorded yet. Open a shift and close it at end of day to build your cash audit log.
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Shift Date</th>
                  <th>Opening Float</th>
                  <th>Cash In</th>
                  <th>Cash Out</th>
                  <th>Expected</th>
                  <th>Counted</th>
                  <th>Variance</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {closedShifts.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.shift_date}</strong></td>
                    <td>{s.opening_float.toLocaleString()} LKR</td>
                    <td style={{ color: "#16a34a" }}>+ {s.cash_collected.toLocaleString()} LKR</td>
                    <td style={{ color: "#dc2626" }}>− {s.cash_expenses.toLocaleString()} LKR</td>
                    <td><strong>{s.expected_cash.toLocaleString()} LKR</strong></td>
                    <td><strong>{(s.actual_counted_cash ?? 0).toLocaleString()} LKR</strong></td>
                    <td>
                      <span
                        className={
                          (s.variance ?? 0) === 0
                            ? styles.pillGreen
                            : (s.variance ?? 0) < 0
                            ? styles.pillRed
                            : styles.pillAmber
                        }
                      >
                        {(s.variance ?? 0) === 0
                          ? "Balanced"
                          : `${(s.variance ?? 0) > 0 ? "+" : ""}${(s.variance ?? 0).toLocaleString()} LKR`}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                      {s.notes || "—"}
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
