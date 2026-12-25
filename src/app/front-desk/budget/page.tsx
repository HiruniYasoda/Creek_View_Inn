"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  Building2,
  Car,
  CreditCard,
  Download,
  Receipt,
  TrendingDown,
  TrendingUp,
  Utensils,
  Wallet,
} from "lucide-react";
import CustomSelect from "@/components/CustomSelect";
import { useFrontDesk } from "@/context/FrontDeskContext";
import {
  computeBudgetProgress,
  computeRevenueAndReceivables,
  downloadMonthlyFinancialReportPdf,
} from "@/lib/frontDeskFinance";
import styles from "./budget.module.css";

function buildMonthOptions() {
  const options = [{ value: "all", label: "All Time (Cumulative)" }];
  const now = new Date();
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const val = d.toISOString().slice(0, 7);
    const lbl = d.toLocaleDateString("en-US", { year: "numeric", month: "long" });
    options.push({ value: val, label: lbl });
  }
  return options;
}

/**
 * Live Revenue, Receivables & Profit/Loss Overview (/front-desk/budget).
 * Zero double entry: pulls directly from Supabase booking_payments and vehicle_bookings.
 */
export default function FrontDeskBudgetOverviewPage() {
  const {
    orders,
    vehicleRequests,
    rooms,
    budgetCategories,
    hotelExpenses,
  } = useFrontDesk();

  const monthOptions = useMemo(() => buildMonthOptions(), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(monthOptions[1]?.value || "all");
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const revenue = useMemo(
    () => computeRevenueAndReceivables(orders, vehicleRequests, rooms, selectedMonth),
    [orders, vehicleRequests, rooms, selectedMonth]
  );

  const budgetProgress = useMemo(
    () => computeBudgetProgress(budgetCategories, hotelExpenses, selectedMonth),
    [budgetCategories, hotelExpenses, selectedMonth]
  );

  const filteredExpenses = useMemo(
    () =>
      selectedMonth === "all"
        ? hotelExpenses
        : hotelExpenses.filter((e) => e.expense_date.startsWith(selectedMonth)),
    [hotelExpenses, selectedMonth]
  );

  const netProfit = revenue.totalCollected - budgetProgress.totalSpent;
  const overBudgetCount = budgetProgress.items.filter((i) => i.alertLevel === "over").length;
  const warningBudgetCount = budgetProgress.items.filter((i) => i.alertLevel === "warning").length;

  const activeMonthLabel =
    monthOptions.find((m) => m.value === selectedMonth)?.label || selectedMonth;

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await downloadMonthlyFinancialReportPdf({
        monthLabel: activeMonthLabel,
        revenue,
        budgetProgress,
        expenses: filteredExpenses,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const streamRows = [
    { label: "Room Stays Collected", value: revenue.roomsCollected, icon: <Building2 size={15} color="var(--primary-gold)" /> },
    { label: "Restaurant & Dining Orders", value: revenue.foodCollected, icon: <Utensils size={15} color="var(--primary-gold)" /> },
    { label: "Vehicle Rentals (In-House & Walk-In)", value: revenue.vehiclesCollected, icon: <Car size={15} color="var(--primary-gold)" /> },
    { label: "Additional Room Charges", value: revenue.additionalCollected, icon: <Receipt size={15} color="var(--primary-gold)" /> },
    { label: "Hospitality Service Charge (10%)", value: revenue.serviceChargeCollected, icon: <TrendingUp size={15} color="var(--primary-gold)" /> },
  ];

  return (
    <div className={styles.wrapper} id="budget-overview-page">
      <div className={styles.topBar}>
        <div>
          <h1 className={styles.pageTitle}>Live Revenue, Receivables &amp; P&amp;L</h1>
          <p className={styles.pageSubtitle}>
            Automated earnings synced from Front Desk payments compared against recorded hotel expenses.
          </p>
        </div>

        <div className={styles.controlsRow}>
          <div style={{ width: "215px" }}>
            <CustomSelect
              compact
              id="budget-month-filter"
              value={selectedMonth}
              onChange={setSelectedMonth}
              options={monthOptions}
            />
          </div>

          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            disabled={downloadingPdf}
            className="btn btn-primary"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}
            id="budget-export-pdf-btn"
          >
            <Download size={15} />
            {downloadingPdf ? "Exporting..." : "Download P&L Report"}
          </button>
        </div>
      </div>

      {(overBudgetCount > 0 || warningBudgetCount > 0) && (
        <div
          className={`${styles.feedbackBanner} ${overBudgetCount > 0 ? styles.feedbackError : ""}`}
          style={
            overBudgetCount === 0
              ? {
                  borderColor: "rgba(217, 119, 6, 0.35)",
                  backgroundColor: "rgba(217, 119, 6, 0.1)",
                  color: "#b45309",
                }
              : undefined
          }
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
            <AlertTriangle size={16} />
            Budget Alert: {overBudgetCount} category over cap, {warningBudgetCount} approaching 75%+ threshold.
          </span>
          <Link href="/front-desk/budget/limits" style={{ color: "inherit", fontWeight: 700 }}>
            Inspect Category Budgets -&gt;
          </Link>
        </div>
      )}

      {/* 4 Primary Finance KPI Cards */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>
            <span>Collected Revenue</span>
            <TrendingUp size={16} color="#16a34a" />
          </div>
          <div className={styles.kpiValue} style={{ color: "#16a34a" }}>
            {revenue.totalCollected.toLocaleString()} LKR
          </div>
          <div className={styles.kpiHint}>
            {revenue.recentPayments.length} verified payment transaction(s)
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>
            <span>Total Expenses</span>
            <TrendingDown size={16} color="#dc2626" />
          </div>
          <div className={styles.kpiValue} style={{ color: "#dc2626" }}>
            {budgetProgress.totalSpent.toLocaleString()} LKR
          </div>
          <div className={styles.kpiHint}>
            {filteredExpenses.length} logged expense voucher(s)
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>
            <span>Net Operating Profit</span>
            <Wallet size={16} color="var(--primary-gold)" />
          </div>
          <div
            className={styles.kpiValue}
            style={{ color: netProfit >= 0 ? "var(--primary-gold)" : "#dc2626" }}
          >
            {netProfit >= 0 ? "+" : ""}
            {netProfit.toLocaleString()} LKR
          </div>
          <div className={styles.kpiHint}>Collected income minus recorded expenses</div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>
            <span>Awaiting Payment (Receivables)</span>
            <AlertTriangle size={16} color="#d97706" />
          </div>
          <div className={styles.kpiValue} style={{ color: "#d97706" }}>
            {revenue.receivablesTotal.toLocaleString()} LKR
          </div>
          <div className={styles.kpiHint}>
            {revenue.receivablesList.length} guest stay / rental balance(s) unpaid
          </div>
        </div>
      </div>

      {/* Stream Breakdown & Payment Method Split */}
      <div className={styles.twoColGrid}>
        <section className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <TrendingUp size={18} color="var(--primary-gold)" />
              Collected Income by Service Stream
            </h2>
            {revenue.discountGrantedTotal > 0 && (
              <span className={styles.pillAmber}>
                Discounts Given: −{revenue.discountGrantedTotal.toLocaleString()} LKR
              </span>
            )}
          </div>

          <div className={styles.ledgerList}>
            {streamRows.map((row) => (
              <div key={row.label} className={styles.ledgerRow}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                  {row.icon}
                  <span>{row.label}</span>
                </span>
                <strong style={{ color: "var(--text-primary)" }}>
                  {row.value.toLocaleString()} LKR
                </strong>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Banknote size={18} color="var(--primary-gold)" />
              Payment Method Breakdown
            </h2>
            <span className={styles.pillNeutral}>Actual Cash vs Bank</span>
          </div>

          <div className={styles.ledgerList}>
            <div className={styles.ledgerRow}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                <Banknote size={15} color="#16a34a" />
                <span>Cash Collected at Reception</span>
              </span>
              <strong style={{ color: "#16a34a" }}>
                {revenue.cashCollected.toLocaleString()} LKR
              </strong>
            </div>

            <div className={styles.ledgerRow}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                <CreditCard size={15} color="var(--primary-gold)" />
                <span>Card Terminal (Visa / Master)</span>
              </span>
              <strong>{revenue.cardCollected.toLocaleString()} LKR</strong>
            </div>

            <div className={styles.ledgerRow}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                <Building2 size={15} color="#2563eb" />
                <span>Bank Transfer / Verified Slips</span>
              </span>
              <strong>{revenue.bankTransferCollected.toLocaleString()} LKR</strong>
            </div>
          </div>
        </section>
      </div>

      {/* Dedicated Unpaid Receivables Table */}
      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <AlertTriangle size={18} color="#d97706" />
            Awaiting Payment / Receivables ({revenue.receivablesList.length})
          </h2>
          <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
            Tracked separately from Cash in Hand so unpaid stays never inflate earnings
          </span>
        </div>

        {revenue.receivablesList.length === 0 ? (
          <div className={styles.emptyNotice}>
            No unpaid confirmed stays or rental balances outstanding.
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Guest &amp; Phone</th>
                  <th>Rooms / Vehicle</th>
                  <th>Status</th>
                  <th>Total Bill</th>
                  <th>Paid So Far</th>
                  <th>Balance Due</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {revenue.receivablesList.map((rec) => (
                  <tr key={rec.id}>
                    <td><strong>{rec.reference}</strong></td>
                    <td>
                      {rec.guestName}
                      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                        {rec.guestPhone}
                      </div>
                    </td>
                    <td>{rec.sourceLabel}</td>
                    <td><span className={styles.pillAmber}>{rec.status}</span></td>
                    <td>{rec.totalBilled.toLocaleString()} LKR</td>
                    <td style={{ color: "#16a34a", fontWeight: 600 }}>
                      {rec.paidSoFar.toLocaleString()} LKR
                    </td>
                    <td style={{ color: "#dc2626", fontWeight: 800 }}>
                      {rec.balanceDue.toLocaleString()} LKR
                    </td>
                    <td>
                      <Link
                        href={rec.href}
                        className="btn btn-secondary"
                        style={{ padding: "0.3rem 0.7rem", fontSize: "0.78rem", textDecoration: "none" }}
                      >
                        Settle
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Collected Transactions */}
      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Receipt size={18} color="var(--primary-gold)" />
            Collected Payment Ledger ({revenue.recentPayments.length})
          </h2>
        </div>

        {revenue.recentPayments.length === 0 ? (
          <div className={styles.emptyNotice}>
            No collected payment records match the selected period yet.
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date / Time</th>
                  <th>Reference</th>
                  <th>Guest</th>
                  <th>Source</th>
                  <th>Channel</th>
                  <th>Method Note</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {revenue.recentPayments.slice(0, 25).map((p) => (
                  <tr key={p.id}>
                    <td style={{ whiteSpace: "nowrap", fontSize: "0.78rem" }}>{p.paidAt}</td>
                    <td>
                      <Link href={p.href} style={{ fontWeight: 700, color: "var(--primary-gold)" }}>
                        {p.reference}
                      </Link>
                    </td>
                    <td>{p.guestName}</td>
                    <td>{p.source}</td>
                    <td>
                      <span className={p.channel === "Cash" ? styles.pillGreen : styles.pillNeutral}>
                        {p.channel}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                      {p.methodLabel}
                    </td>
                    <td style={{ fontWeight: 700, color: "#16a34a", whiteSpace: "nowrap" }}>
                      + {p.amount.toLocaleString()} LKR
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
