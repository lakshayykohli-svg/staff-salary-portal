export type UserRole = "MASTER" | "OUTLET_USER";
export type SlipTypeValue = "SALARY" | "ADVANCE";

export interface OutletItem {
  id: string;
  name: string;
}

export interface PortalUser {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  outletIds: string[];
  outlets: OutletItem[];
}

export interface EmployeeSummary {
  id: string;
  empCode: string;
  name: string;
  outletId: string;
  isActive: boolean;
  createdAt: string;
  outlet: OutletItem;
  salaryCount: number;
  advanceCount: number;
  totalSlips: number;
  latestSlipDate: string | null;
}

export interface SlipItem {
  id: string;
  type: SlipTypeValue;
  slipDate: string;
  note: string | null;
  fileName: string;
  mimeType: string;
  fileSize: number;
  uploadedById: string;
  createdAt: string;
  uploadedBy: {
    id: string;
    name: string;
    username: string;
  };
  canDelete: boolean;
}

export interface ManagedUserItem {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  outlets: OutletItem[];
  uploadedSlipsCount: number;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const FULL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function formatSlipDate(isoString: string): string {
  const datePart = isoString.slice(0, 10);
  const [year, month, day] = datePart.split("-").map(Number);
  if (!year || !month || !day || month < 1 || month > 12) {
    return datePart;
  }
  return `${String(day).padStart(2, "0")} ${SHORT_MONTHS[month - 1]} ${year}`;
}

export function formatMonthLabel(yearMonth: string): string {
  const [year, month] = yearMonth.split("-").map(Number);
  if (!year || !month || month < 1 || month > 12) {
    return yearMonth;
  }
  return `${FULL_MONTHS[month - 1]} ${year}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getTodayLocalDateInput(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
