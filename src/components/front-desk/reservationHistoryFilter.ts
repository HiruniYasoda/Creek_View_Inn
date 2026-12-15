import type {
  FrontDeskReservationItem,
  ReservationStatus,
} from "./frontDeskTypes";

export type DateFilterMode = "check_in" | "check_out" | "both";
export type SearchFilterMode = "all" | "nic";

export interface ReservationHistoryFilterCriteria {
  statusFilter: "all" | ReservationStatus;
  dateMode: DateFilterMode;
  checkInDate: string;
  checkOutDate: string;
  searchMode: SearchFilterMode;
  searchQuery: string;
}

/**
 * Filters and sorts reservation history across Confirmed, Pending Holds,
 * Cancelled / Expired, and Checked-Out records using date-mode toggles
 * (Check-In, Check-Out, or Both) and optional strict NIC lookup.
 */
export function filterReservationHistory(
  orders: FrontDeskReservationItem[],
  criteria: ReservationHistoryFilterCriteria
): FrontDeskReservationItem[] {
  const query = criteria.searchQuery.trim().toLowerCase();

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

    // Quick NIC toggle restricts text matching strictly to NIC / Passport numbers
    if (criteria.searchMode === "nic") {
      return item.guest_nic.toLowerCase().includes(query);
    }

    return (
      item.booking_reference.toLowerCase().includes(query) ||
      item.guest_name.toLowerCase().includes(query) ||
      item.guest_nic.toLowerCase().includes(query) ||
      item.guest_phone.toLowerCase().includes(query) ||
      item.room_labels.some((room) => room.toLowerCase().includes(query))
    );
  });

  // Order history with latest check-in dates first so recent and upcoming stays stay visible
  return [...filtered].sort((a, b) => b.check_in.localeCompare(a.check_in));
}
