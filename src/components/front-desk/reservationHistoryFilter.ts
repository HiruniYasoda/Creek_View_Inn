import type {
  FrontDeskReservationItem,
  ReservationStatus,
} from "./frontDeskTypes";

export type DateFilterMode = "check_in" | "check_out" | "both";

export interface ReservationHistoryFilterCriteria {
  statusFilter: "all" | ReservationStatus;
  dateMode: DateFilterMode;
  checkInDate: string;
  checkOutDate: string;
  nicQuery: string;
}

/**
 * Filters and sorts reservation history across Confirmed, Pending Holds,
 * Cancelled / Expired, and Checked-Out records using date-mode toggles
 * (Check-In, Check-Out, or Both) and strict NIC / Passport filtering.
 */
export function filterReservationHistory(
  orders: FrontDeskReservationItem[],
  criteria: ReservationHistoryFilterCriteria
): FrontDeskReservationItem[] {
  const query = criteria.nicQuery.trim().toLowerCase();

  const filtered = orders.filter((item) => {
    if (criteria.statusFilter !== "all" && item.status !== criteria.statusFilter) {
      return false;
    }

    // Apply date filtering according to the officer's selected date toggle
    if (criteria.dateMode === "check_in" && criteria.checkInDate) {
      if (item.check_in !== criteria.checkInDate) return false;
    } else if (criteria.dateMode === "check_out" && criteria.checkOutDate) {
      if (item.check_out !== criteria.checkOutDate) return false;
    } else if (criteria.dateMode === "both") {
      if (criteria.checkInDate && criteria.checkOutDate) {
        if (item.check_in < criteria.checkInDate || item.check_out > criteria.checkOutDate) {
          return false;
        }
      } else if (criteria.checkInDate && item.check_in !== criteria.checkInDate) {
        return false;
      } else if (criteria.checkOutDate && item.check_out !== criteria.checkOutDate) {
        return false;
      }
    }

    if (!query) return true;

    return item.guest_nic.toLowerCase().includes(query);
  });

  // Order history with latest check-in dates first so recent and upcoming stays stay visible
  return [...filtered].sort((a, b) => b.check_in.localeCompare(a.check_in));
}
