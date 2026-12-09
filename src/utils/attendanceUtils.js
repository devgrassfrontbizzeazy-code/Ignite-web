/**
 * Utilities for monthly attendance filtering, record limiting,
 * and monthly statistics calculation matching backend attendance rules.
 */

const MONTH_FORMAT_RE = /^\d{4}-\d{2}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}/;

/**
 * Formats a Date instance into local YYYY-MM-DD.
 * Avoids UTC date shifts around midnight.
 */
export const getLocalTodayString = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

/**
 * Returns local YYYY-MM for a Date instance.
 */
export const getCurrentMonthString = (date = new Date()) => {
  return getLocalTodayString(date).slice(0, 7);
};

/**
 * Formats YYYY-MM into a human-readable month and year label (e.g. "December 2026").
 */
export const getMonthDisplayLabel = (monthStr) => {
  if (!monthStr || !MONTH_FORMAT_RE.test(monthStr)) {
    return monthStr || "";
  }
  const [year, month] = monthStr.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
};

/**
 * Shifts a YYYY-MM string by a delta number of months.
 */
export const shiftMonthString = (monthStr, deltaMonths) => {
  if (!monthStr || !MONTH_FORMAT_RE.test(monthStr)) {
    return getCurrentMonthString();
  }
  const [year, month] = monthStr.split("-").map(Number);
  const shifted = new Date(year, month - 1 + deltaMonths, 1);
  return getCurrentMonthString(shifted);
};

/**
 * Computes inclusive [startDate, endDate] YYYY-MM-DD bounds for a selected month.
 * For the current ongoing month, endDate is capped at todayStr.
 * For completed previous months, endDate is the last calendar day of that month.
 * For future months, returns isFuture: true and null bounds.
 */
export const getMonthBounds = (monthStr, todayStr = getLocalTodayString()) => {
  if (!monthStr || !MONTH_FORMAT_RE.test(monthStr)) {
    return { startDate: null, endDate: null, isFuture: false, isCurrentMonth: false };
  }

  const currentMonth = todayStr.slice(0, 7);
  if (monthStr > currentMonth) {
    return { startDate: null, endDate: null, isFuture: true, isCurrentMonth: false };
  }

  const [year, month] = monthStr.split("-").map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  const startDate = `${monthStr}-01`;
  const monthEnd = `${monthStr}-${String(lastDay).padStart(2, "0")}`;
  const isCurrentMonth = monthStr === currentMonth;
  const endDate = isCurrentMonth ? todayStr : monthEnd;

  return { startDate, endDate, isFuture: false, isCurrentMonth };
};

/**
 * Maps a selected YYYY-MM month to the smallest backend /attendance/history/
 * range parameter ('1m' | '3m' | '6m' | '1y') that covers the 1st of that month.
 */
export const getHistoryRangeForMonth = (monthStr, todayStr = getLocalTodayString()) => {
  if (!monthStr || !MONTH_FORMAT_RE.test(monthStr)) {
    return "1m";
  }

  const [year, month] = monthStr.split("-").map(Number);
  const [todayYear, todayMonth, todayDay] = todayStr.split("-").map(Number);
  const monthStart = new Date(year, month - 1, 1);
  const todayDate = new Date(todayYear, todayMonth - 1, todayDay);

  // +2 day buffer covers inclusive start + potential 4:00 AM business-date/timezone offset
  const daysNeeded = Math.max(1, Math.floor((todayDate - monthStart) / 86400000) + 2);

  if (daysNeeded <= 30) return "1m";
  if (daysNeeded <= 90) return "3m";
  if (daysNeeded <= 180) return "6m";
  return "1y";
};

/**
 * Extracts normalized YYYY-MM-DD from an attendance history record.
 */
export const extractRecordIsoDate = (record) => {
  const raw = record?.attendanceDate || record?.date;
  if (!raw) return null;
  const str = String(raw).trim();
  if (ISO_DATE_RE.test(str)) {
    return str.slice(0, 10);
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return getLocalTodayString(parsed);
  }
  return null;
};

/**
 * Filters attendance records strictly to the selected calendar month
 * (ending at todayStr for the ongoing month), sorted newest-first.
 */
export const filterAttendanceRecordsByMonth = (
  records = [],
  monthStr,
  todayStr = getLocalTodayString()
) => {
  if (!Array.isArray(records) || records.length === 0) {
    return [];
  }

  const { startDate, endDate, isFuture } = getMonthBounds(monthStr, todayStr);
  if (isFuture || !startDate || !endDate) {
    return [];
  }

  return records
    .filter((record) => {
      const recordDate = extractRecordIsoDate(record);
      return Boolean(recordDate && recordDate >= startDate && recordDate <= endDate);
    })
    .sort((a, b) => {
      const dateA = extractRecordIsoDate(a) || "";
      const dateB = extractRecordIsoDate(b) || "";
      return dateB.localeCompare(dateA);
    });
};

/**
 * Returns at most `limit` latest attendance records from a month's records.
 */
export const getLatestAttendanceRecords = (monthRecords = [], limit = 10) => {
  if (!Array.isArray(monthRecords) || monthRecords.length === 0 || limit <= 0) {
    return [];
  }

  return [...monthRecords]
    .sort((a, b) => {
      const dateA = extractRecordIsoDate(a) || "";
      const dateB = extractRecordIsoDate(b) || "";
      return dateB.localeCompare(dateA);
    })
    .slice(0, limit);
};

/**
 * Returns the table records to display for the current view mode:
 * - Default view (no month explicitly selected): latest `defaultLimit` (10) records.
 * - Explicit month selection: all records for that selected month (no limit).
 */
export const getDisplayedAttendanceRecords = (
  monthRecords = [],
  { isExplicitMonthSelection = false, defaultLimit = 10 } = {}
) => {
  if (!Array.isArray(monthRecords) || monthRecords.length === 0) {
    return [];
  }

  if (isExplicitMonthSelection) {
    return [...monthRecords].sort((a, b) => {
      const dateA = extractRecordIsoDate(a) || "";
      const dateB = extractRecordIsoDate(b) || "";
      return dateB.localeCompare(dateA);
    });
  }

  return getLatestAttendanceRecords(monthRecords, defaultLimit);
};

/**
 * Formats integer seconds into "Xh YYm" matching backend format_seconds_to_hh_mm.
 */
export const formatSecondsToHhMm = (seconds = 0) => {
  const safeSec = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(safeSec / 3600);
  const minutes = Math.floor((safeSec % 3600) / 60);
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
};

const getRecordWorkedSeconds = (record) => {
  if (typeof record?.workingSeconds === "number" && Number.isFinite(record.workingSeconds)) {
    return Math.max(0, Math.floor(record.workingSeconds));
  }
  const hoursStr = String(record?.hours || "");
  const match = hoursStr.match(/(\d+)\s*h\s*(\d+)\s*m/i);
  if (match) {
    return Number(match[1]) * 3600 + Number(match[2]) * 60;
  }
  return 0;
};

/**
 * Calculates the 4 monthly attendance statistics from complete monthly records
 * using the same scheduling, holiday, weekly-off, and leave rules as the backend.
 */
export const calculateMonthlyAttendanceStats = (monthRecords = []) => {
  const presentDates = new Set();
  let scheduledDays = 0;
  let absentDays = 0;
  let totalWorkedSeconds = 0;

  if (Array.isArray(monthRecords)) {
    monthRecords.forEach((record, index) => {
      const statusLower = String(record?.status || "").trim().toLowerCase();
      const approvalUpper = String(record?.approvalStatus || "").trim().toUpperCase();
      const dateKey = extractRecordIsoDate(record) || `idx-${index}`;
      const workedSeconds = getRecordWorkedSeconds(record);

      const isPresentRecord =
        Boolean(record?.id) ||
        statusLower === "present" ||
        statusLower === "approved" ||
        statusLower === "pending" ||
        statusLower === "rejected";

      const isHolidayOrOff = statusLower === "holiday";

      if (isPresentRecord) {
        presentDates.add(dateKey);
        totalWorkedSeconds += workedSeconds;
        // Working on a holiday/weekly-off adds worked hours & present day,
        // without inflating scheduled working days.
        if (!record?.holidayName) {
          scheduledDays += 1;
        }
      } else if (!isHolidayOrOff) {
        scheduledDays += 1;
        const isExcusedLeave =
          statusLower.includes("leave") ||
          approvalUpper === "APPROVED" ||
          approvalUpper === "PENDING";
        if (!isExcusedLeave) {
          absentDays += 1;
        }
      }
    });
  }

  const presentDays = presentDates.size;
  const attendedDays = Math.max(0, scheduledDays - absentDays);
  const attendanceRate =
    scheduledDays === 0
      ? 0
      : Math.min(100, Math.max(0, Math.trunc((attendedDays / scheduledDays) * 100)));

  const totalHoursFormatted = formatSecondsToHhMm(totalWorkedSeconds);
  const avgSecondsPerDay = Math.floor(totalWorkedSeconds / Math.max(1, presentDays));
  const avgHoursFormatted = formatSecondsToHhMm(avgSecondsPerDay);

  return [
    {
      label: "Attendance Rate",
      value: `${attendanceRate}%`,
      description: `${attendedDays} of ${scheduledDays} scheduled days`,
      trend: scheduledDays > 0 ? `${attendanceRate}%` : null,
    },
    {
      label: "Present Days",
      value: String(presentDays),
      description: `Out of ${scheduledDays} scheduled days`,
    },
    {
      label: "Absent Days",
      value: String(absentDays),
      description: `${absentDays} unplanned absence${absentDays === 1 ? "" : "s"}`,
    },
    {
      label: "Total Working Hours",
      value: totalHoursFormatted,
      description: `Avg ${avgHoursFormatted} / day`,
    },
  ];
};
