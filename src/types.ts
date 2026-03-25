// src/types.ts

/** Response from GET /api/v1/biblios */
export interface KohaBiblio {
  biblio_id: number;
  title: string | null;
  author: string | null;
  isbn: string | null;
  issn: string | null;
  publication_year: string | null;
  copyright_date: number | null;
  item_type: string | null;
  publisher: string | null;
  subtitle: string | null;
  abstract: string | null;
  notes: string | null;
  pages: string | null;
  series_title: string | null;
}

/** Response from GET /api/v1/biblios/{id}/items */
export interface KohaItem {
  item_id: number;
  biblio_id: number;
  callnumber: string | null;
  location: string | null;
  home_library_id: string | null;
  holding_library_id: string | null;
  checked_out_date: string | null;
  lost_status: number;
  not_for_loan_status: number;
  withdrawn: number;
  damaged_status: number;
  item_type_id: string | null;
  copy_number: string | null;
}

/** Simplified book result returned by search_books tool */
export interface BookResult {
  biblio_id: number;
  title: string;
  author: string;
  isbn: string;
  publication_year: string;
  item_type: string;
  publisher: string;
}

/** Item availability status */
export type ItemStatus = "Available" | "Checked Out" | "Lost" | "Not for Loan" | "Withdrawn" | "Damaged";

/** Simplified item result returned by check_availability tool */
export interface ItemResult {
  callnumber: string;
  location: string;
  library: string;
  status: ItemStatus;
}

/** Response from check_availability tool */
export interface AvailabilityResult {
  biblio_id: number;
  title: string;
  author: string;
  total_items: number;
  available: number;
  checked_out: number;
  items: ItemResult[];
}
