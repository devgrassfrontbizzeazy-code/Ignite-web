import assert from "node:assert/strict";
import test from "node:test";

import {
  buildOptimisticPunchInAttendance,
  buildOptimisticPunchOutAttendance,
  calculateMonthlyAttendanceStats,
  filterAttendanceRecordsByMonth,
  formatAttendanceTimeLabel,
  getDisplayedAttendanceRecords,
  getHistoryRangeForMonth,
  getLatestAttendanceRecords,
  getMonthBounds,
  mergeServerAttendanceData,
} from "./attendanceUtils.js";

const makePresent = (dateStr, workingSeconds = 8 * 3600, extra = {}) => ({
  id: Number(dateStr.replaceAll("-", "")),
  attendanceDate: dateStr,
  date: dateStr,
  status: "Approved",
  approvalStatus: "APPROVED",
  workingSeconds,
  holidayName: null,
  ...extra,
});

const makeAbsent = (dateStr, extra = {}) => ({
  id: null,
  attendanceDate: dateStr,
  date: dateStr,
  status: "Absent",
  approvalStatus: null,
  workingSeconds: 0,
  holidayName: null,
  ...extra,
});

const makeHoliday = (dateStr, holidayName = "Weekly Off") => ({
  id: null,
  attendanceDate: dateStr,
  date: dateStr,
  status: "Holiday",
  approvalStatus: null,
  workingSeconds: 0,
  holidayName,
});

const makeLeave = (dateStr, status = "Paid Leave", approvalStatus = "APPROVED") => ({
  id: null,
  attendanceDate: dateStr,
  date: dateStr,
  status,
  approvalStatus,
  workingSeconds: 0,
  holidayName: "Annual Leave (Paid)",
});

test("current month with >10 records caps table at latest 10 while stats aggregate full month", () => {
  const today = "2026-12-20";
  const rawRecords = [
    // Previous month leakage that must be excluded
    makePresent("2026-11-28", 8 * 3600),
    makeAbsent("2026-11-29"),
    makeHoliday("2026-11-30"),
    // Current month Dec 1-20 (20 days total):
    // Days 1-10: 8 present (8h each = 64h), 1 absent (Dec 4), 1 holiday (Dec 6)
    makePresent("2026-12-01", 8 * 3600),
    makePresent("2026-12-02", 8 * 3600),
    makePresent("2026-12-03", 8 * 3600),
    makeAbsent("2026-12-04"),
    makePresent("2026-12-05", 8 * 3600),
    makeHoliday("2026-12-06"),
    makePresent("2026-12-07", 8 * 3600),
    makePresent("2026-12-08", 8 * 3600),
    makePresent("2026-12-09", 8 * 3600),
    makePresent("2026-12-10", 8 * 3600),
    // Days 11-20: 7 present (9h each = 63h), 1 absent (Dec 14), 1 paid leave (Dec 15), 1 holiday (Dec 13)
    makePresent("2026-12-11", 9 * 3600),
    makePresent("2026-12-12", 9 * 3600),
    makeHoliday("2026-12-13"),
    makeAbsent("2026-12-14"),
    makeLeave("2026-12-15"),
    makePresent("2026-12-16", 9 * 3600),
    makePresent("2026-12-17", 9 * 3600),
    makePresent("2026-12-18", 9 * 3600),
    makePresent("2026-12-19", 9 * 3600),
    makePresent("2026-12-20", 9 * 3600),
  ];

  const monthRecords = filterAttendanceRecordsByMonth(rawRecords, "2026-12", today);
  assert.equal(monthRecords.length, 20);
  assert.ok(monthRecords.every((r) => r.attendanceDate.startsWith("2026-12")));

  const latestTen = getLatestAttendanceRecords(monthRecords, 10);
  assert.equal(latestTen.length, 10);
  assert.equal(latestTen[0].attendanceDate, "2026-12-20");
  assert.equal(latestTen[9].attendanceDate, "2026-12-11");

  const stats = calculateMonthlyAttendanceStats(monthRecords);
  assert.equal(stats.length, 4);
  assert.ok(!stats.some((s) => s.label === "Late Arrivals"));

  // 15 present + 1 leave + 2 absent = 18 scheduled days; 16 attended -> Math.trunc(16/18 * 100) = 88%
  assert.deepEqual(stats[0], {
    label: "Attendance Rate",
    value: "88%",
    description: "16 of 18 scheduled days",
    trend: "88%",
  });
  assert.deepEqual(stats[1], {
    label: "Present Days",
    value: "15",
    description: "Out of 18 scheduled days",
  });
  assert.deepEqual(stats[2], {
    label: "Absent Days",
    value: "2",
    description: "2 unplanned absences",
  });
  // Total hours = 64h + 63h = 127h 00m; Avg = 127h / 15 = 8h 28m
  assert.deepEqual(stats[3], {
    label: "Total Working Hours",
    value: "127h 00m",
    description: "Avg 8h 28m / day",
  });
});

test("current month on early date (Dec 9) shows all 9 records and month-to-date stats", () => {
  const today = "2026-12-09";
  const rawRecords = [
    makePresent("2026-11-30", 8 * 3600),
    makePresent("2026-12-01", 8 * 3600),
    makePresent("2026-12-02", 8 * 3600),
    makePresent("2026-12-03", 8 * 3600),
    makePresent("2026-12-04", 8 * 3600),
    makeHoliday("2026-12-05"),
    makeHoliday("2026-12-06"),
    makePresent("2026-12-07", 8 * 3600),
    makeAbsent("2026-12-08"),
    makePresent("2026-12-09", 4 * 3600),
  ];

  const monthRecords = filterAttendanceRecordsByMonth(rawRecords, "2026-12", today);
  assert.equal(monthRecords.length, 9);

  const latestTen = getLatestAttendanceRecords(monthRecords, 10);
  assert.equal(latestTen.length, 9);
  assert.equal(latestTen[0].attendanceDate, "2026-12-09");
  assert.equal(latestTen[8].attendanceDate, "2026-12-01");

  const stats = calculateMonthlyAttendanceStats(monthRecords);
  // 6 present, 1 absent, 2 holidays -> 7 scheduled days, 6 attended -> 85%
  assert.equal(stats[0].value, "85%");
  assert.equal(stats[1].value, "6");
  assert.equal(stats[2].value, "1");
  assert.equal(stats[3].value, "44h 00m");
});

test("previous month selection isolates only that completed month", () => {
  const today = "2026-12-20";
  const bounds = getMonthBounds("2026-11", today);
  assert.deepEqual(bounds, {
    startDate: "2026-11-01",
    endDate: "2026-11-30",
    isFuture: false,
    isCurrentMonth: false,
  });

  const rawRecords = [
    makePresent("2026-10-31", 8 * 3600),
    makePresent("2026-11-01", 8 * 3600),
    makePresent("2026-11-15", 7 * 3600 + 1800),
    makeAbsent("2026-11-30"),
    makePresent("2026-12-01", 8 * 3600),
  ];

  const novRecords = filterAttendanceRecordsByMonth(rawRecords, "2026-11", today);
  assert.deepEqual(
    novRecords.map((r) => r.attendanceDate),
    ["2026-11-30", "2026-11-15", "2026-11-01"]
  );

  const stats = calculateMonthlyAttendanceStats(novRecords);
  assert.equal(stats[0].value, "66%");
  assert.equal(stats[1].value, "2");
  assert.equal(stats[2].value, "1");
  assert.equal(stats[3].value, "15h 30m");
});

test("empty month and future month return zero statistics and empty arrays", () => {
  const today = "2026-12-09";
  assert.deepEqual(
    filterAttendanceRecordsByMonth([makePresent("2026-12-09")], "2027-01", today),
    []
  );

  const emptyStats = calculateMonthlyAttendanceStats([]);
  assert.deepEqual(emptyStats, [
    {
      label: "Attendance Rate",
      value: "0%",
      description: "0 of 0 scheduled days",
      trend: null,
    },
    {
      label: "Present Days",
      value: "0",
      description: "Out of 0 scheduled days",
    },
    {
      label: "Absent Days",
      value: "0",
      description: "0 unplanned absences",
    },
    {
      label: "Total Working Hours",
      value: "0h 00m",
      description: "Avg 0h 00m / day",
    },
  ]);
});

test("pending leave and working on a holiday preserve backend calculation rules", () => {
  const monthRecords = [
    // Pending leave counts as scheduled day, NOT unplanned absence
    makeAbsent("2026-12-02", {
      approvalStatus: "PENDING",
      holidayName: "Leave Request Pending (Casual Leave)",
    }),
    // Working on a weekly off adds present day & hours without inflating scheduled days
    makePresent("2026-12-06", 5 * 3600, { holidayName: "Weekly Off" }),
  ];

  const stats = calculateMonthlyAttendanceStats(monthRecords);
  assert.equal(stats[0].value, "100%");
  assert.equal(stats[0].description, "1 of 1 scheduled days");
  assert.equal(stats[1].value, "1");
  assert.equal(stats[2].value, "0");
  assert.equal(stats[3].value, "5h 00m");
});

test("default view vs explicit month selection: latest 10 vs all month records with identical stats", () => {
  const today = "2026-12-20";
  const decRecords = Array.from({ length: 20 }, (_, i) => {
    const day = String(i + 1).padStart(2, "0");
    return makePresent(`2026-12-${day}`, 8 * 3600);
  });
  const monthRecords = filterAttendanceRecordsByMonth(decRecords, "2026-12", today);

  // 1. Default view (no month selected) -> latest 10 records only
  const defaultDisplayed = getDisplayedAttendanceRecords(monthRecords, {
    isExplicitMonthSelection: false,
  });
  assert.equal(defaultDisplayed.length, 10);
  assert.equal(defaultDisplayed[0].attendanceDate, "2026-12-20");
  assert.equal(defaultDisplayed[9].attendanceDate, "2026-12-11");

  // 2. Explicitly selecting current month -> all 20 records of December
  const explicitCurrentDisplayed = getDisplayedAttendanceRecords(monthRecords, {
    isExplicitMonthSelection: true,
  });
  assert.equal(explicitCurrentDisplayed.length, 20);
  assert.equal(explicitCurrentDisplayed[0].attendanceDate, "2026-12-20");
  assert.equal(explicitCurrentDisplayed[19].attendanceDate, "2026-12-01");

  // 3. Statistics remain identical between default and explicit views of the same month
  assert.deepEqual(
    calculateMonthlyAttendanceStats(monthRecords),
    calculateMonthlyAttendanceStats(explicitCurrentDisplayed)
  );

  // 4. Explicitly selecting previous month -> all 30 records of November (no 10-record cap)
  const novRaw = Array.from({ length: 30 }, (_, i) => {
    const day = String(i + 1).padStart(2, "0");
    return makePresent(`2026-11-${day}`, 8 * 3600);
  });
  const novRecords = filterAttendanceRecordsByMonth(novRaw, "2026-11", today);
  const explicitPrevDisplayed = getDisplayedAttendanceRecords(novRecords, {
    isExplicitMonthSelection: true,
  });
  assert.equal(explicitPrevDisplayed.length, 30);
  assert.equal(explicitPrevDisplayed[0].attendanceDate, "2026-11-30");
  assert.equal(explicitPrevDisplayed[29].attendanceDate, "2026-11-01");

  // 5. Resetting selection back to default restores latest 10 records
  const resetDisplayed = getDisplayedAttendanceRecords(monthRecords, {
    isExplicitMonthSelection: false,
  });
  assert.equal(resetDisplayed.length, 10);
});

test("getHistoryRangeForMonth selects smallest covering range including 31-day month boundary", () => {
  assert.equal(getHistoryRangeForMonth("2026-12", "2026-12-09"), "1m");
  assert.equal(getHistoryRangeForMonth("2026-12", "2026-12-31"), "3m");
  assert.equal(getHistoryRangeForMonth("2026-11", "2026-12-09"), "3m");
  assert.equal(getHistoryRangeForMonth("2026-07", "2026-12-09"), "6m");
  assert.equal(getHistoryRangeForMonth("2026-01", "2026-12-09"), "1y");
});

test("business-date boundary on 1st of month before 4:00 AM keeps previous month consistent", () => {
  const backendBusinessDate = "2026-11-30";
  const businessMonth = backendBusinessDate.slice(0, 7);
  const novRecords = [
    makePresent("2026-11-30", 7 * 3600),
    makePresent("2026-11-01", 8 * 3600),
    makeAbsent("2026-11-29"),
    makePresent("2026-12-01", 1 * 3600),
  ];

  const filtered = filterAttendanceRecordsByMonth(
    novRecords,
    businessMonth,
    backendBusinessDate
  );

  assert.deepEqual(
    filtered.map((r) => r.attendanceDate),
    ["2026-11-30", "2026-11-01", "2026-11-29"].sort((a, b) => b.localeCompare(a))
  );
});

test("buildOptimisticPunchInAttendance & mergeServerAttendanceData immediately reflect WORKING status and preserve shift", () => {
  const prev = {
    attendanceDate: "2026-12-10",
    status: "NOT_STARTED",
    checkInAt: null,
    checkOutAt: null,
    workingDuration: 0,
    shift: { shiftStart: "09:30 AM", shiftEnd: "06:30 PM" },
  };
  const now = new Date("2026-12-10T04:00:00.000Z");
  const optimistic = buildOptimisticPunchInAttendance(prev, now);

  assert.equal(optimistic.status, "WORKING");
  assert.equal(optimistic.checkInAt, now.toISOString());
  assert.equal(optimistic.checkInTimeFormatted, formatAttendanceTimeLabel(now));
  assert.equal(optimistic.checkOutAt, null);
  assert.deepEqual(optimistic.shift, prev.shift);

  const serverResponse = {
    status: "WORKING",
    checkInAt: "2026-12-10T04:00:01.000Z",
    checkOutAt: null,
    workingDuration: 1,
  };
  const synced = mergeServerAttendanceData(prev, serverResponse);
  assert.equal(synced.status, "WORKING");
  assert.equal(synced.checkInAt, "2026-12-10T04:00:01.000Z");
  assert.equal(synced.checkInTimeFormatted, formatAttendanceTimeLabel("2026-12-10T04:00:01.000Z"));
  assert.deepEqual(synced.shift, prev.shift);
});

test("buildOptimisticPunchOutAttendance freezes live working duration and marks PENDING_APPROVAL", () => {
  const prev = {
    attendanceDate: "2026-12-10",
    status: "WORKING",
    checkInAt: "2026-12-10T04:00:00.000Z",
    checkInTimeFormatted: "09:30 AM",
    checkOutAt: null,
    workingDuration: 120,
    shift: { shiftStart: "09:30 AM", shiftEnd: "06:30 PM" },
  };
  const now = new Date("2026-12-10T12:30:00.000Z");
  const optimistic = buildOptimisticPunchOutAttendance(prev, 28805, now);

  assert.equal(optimistic.status, "PENDING_APPROVAL");
  assert.equal(optimistic.checkInTimeFormatted, "09:30 AM");
  assert.equal(optimistic.checkOutAt, now.toISOString());
  assert.equal(optimistic.checkOutTimeFormatted, formatAttendanceTimeLabel(now));
  assert.equal(optimistic.workingDuration, 28805);
});
