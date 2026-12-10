import { useMemo, useState } from "react";
import {
  FiCalendar,
  FiChevronLeft,
  FiChevronRight,
  FiDownload,
  FiList,
  FiX,
} from "react-icons/fi";

import DatePicker from "../../common/DatePicker/DatePicker";
import {
  extractRecordIsoDate,
  getCurrentMonthString,
  getDisplayedAttendanceRecords,
  getLocalTodayString,
  getMonthDisplayLabel,
  shiftMonthString,
} from "../../../utils/attendanceUtils";

import "./AttendanceHistory.css";

const WEEKDAYS = [
  { full: "Sun", short: "Su" },
  { full: "Mon", short: "Mo" },
  { full: "Tue", short: "Tu" },
  { full: "Wed", short: "We" },
  { full: "Thu", short: "Th" },
  { full: "Fri", short: "Fr" },
  { full: "Sat", short: "Sa" },
];

const formatReadableDate = (isoDate) => {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const AttendanceHistory = ({
  records = [],
  selectedMonth = "",
  effectiveMonth,
  maxMonth,
  onSelectMonth,
  onViewDetails,
  loading = false,
}) => {
  const [view, setView] = useState("table");
  const [selectedCalendarDate, setSelectedCalendarDate] = useState("");
  const todayStr = getLocalTodayString();
  const effectiveMaxMonth = maxMonth || getCurrentMonthString();
  const isExplicitMonthSelection = Boolean(selectedMonth);
  const activeMonth = selectedMonth || effectiveMonth || effectiveMaxMonth;

  const [yearNum, monthNum] = activeMonth.split("-").map(Number);
  const calendarYear = yearNum || new Date().getFullYear();
  const calendarMonth = (monthNum || new Date().getMonth() + 1) - 1;

  const selectedMonthLabel = getMonthDisplayLabel(activeMonth);
  const monthName = new Date(calendarYear, calendarMonth, 1).toLocaleString("en-US", {
    month: "long",
  });

  const displayedRecords = useMemo(
    () =>
      getDisplayedAttendanceRecords(records, {
        isExplicitMonthSelection,
        defaultLimit: 10,
      }),
    [records, isExplicitMonthSelection]
  );

  const firstDayOfMonth = new Date(calendarYear, calendarMonth, 1).getDay();
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();

  const calendarCells = [
    ...Array(firstDayOfMonth).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  const getRecordForDate = (day) => {
    if (!day) return null;

    const dateString = `${calendarYear}-${String(calendarMonth + 1).padStart(
      2,
      "0",
    )}-${String(day).padStart(2, "0")}`;

    return records.find((record) => extractRecordIsoDate(record) === dateString);
  };

  const defaultSelectedDateForMonth = useMemo(() => {
    if (todayStr.startsWith(activeMonth)) {
      return todayStr;
    }
    const latestRecord = records.find((r) =>
      String(extractRecordIsoDate(r) || "").startsWith(activeMonth)
    );
    return extractRecordIsoDate(latestRecord) || `${activeMonth}-01`;
  }, [activeMonth, records, todayStr]);

  const activeCalendarDate =
    selectedCalendarDate && selectedCalendarDate.startsWith(activeMonth)
      ? selectedCalendarDate
      : defaultSelectedDateForMonth;

  const activeCalendarRecord = useMemo(
    () =>
      records.find((record) => extractRecordIsoDate(record) === activeCalendarDate) ||
      null,
    [records, activeCalendarDate]
  );

  const isCompactCalendarViewport = () =>
    typeof window !== "undefined" &&
    window.matchMedia?.("(max-width: 640px)").matches;

  const getStatusClass = (record) => {
    if (!record) return "";

    const status = String(record.status || "").toLowerCase();

    if (status.includes("holiday")) return "holiday";
    if (status.includes("absent")) return "absent";
    if (status.includes("reject")) return "rejected";
    if (status.includes("pending")) return "pending";
    if (status.includes("late")) return "late";
    if (status.includes("approv")) return "approved";
    if (status.includes("present")) return "present";

    return "present";
  };

  const canGoNextMonth = activeMonth < effectiveMaxMonth;

  const goToPreviousMonth = () => {
    onSelectMonth?.(shiftMonthString(activeMonth, -1));
  };

  const goToNextMonth = () => {
    if (!canGoNextMonth) return;
    const nextMonth = shiftMonthString(activeMonth, 1);
    if (nextMonth <= effectiveMaxMonth) {
      onSelectMonth?.(nextMonth);
    }
  };

  const handleExport = () => {
    if (!records.length) return;
    const headers = [
      "Date",
      "Check In",
      "Break Period",
      "Check Out",
      "Working Hours",
      "Status",
    ];
    const csvRows = [
      headers.join(","),
      ...records.map((r) =>
        [
          `"${r.date}"`,
          `"${r.checkIn}"`,
          `"${r.breakPeriod}"`,
          `"${r.checkOut}"`,
          `"${r.hours}"`,
          `"${r.status}"`,
        ].join(","),
      ),
    ];
    const blob = new Blob([csvRows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `attendance_history_${activeMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="attendance-history">
      {/* HEADER */}
      <div className="attendance-history__header">
        <div>
          <h2>Attendance History</h2>
          <p>
            {view === "calendar"
              ? `Showing daily attendance overview for ${selectedMonthLabel}.`
              : isExplicitMonthSelection
              ? `Showing all ${records.length} attendance record${records.length === 1 ? "" : "s"} for ${selectedMonthLabel}.`
              : records.length > 10
              ? `Showing latest 10 of ${records.length} attendance records for ${selectedMonthLabel}.`
              : `Showing attendance records for ${selectedMonthLabel}.`}
          </p>
        </div>

        <div className="attendance-history__actions">
          <button
            type="button"
            className={view === "table" ? "active" : ""}
            onClick={() => setView("table")}
          >
            <FiList />
            Table
          </button>

          <button
            type="button"
            className={view === "calendar" ? "active" : ""}
            onClick={() => setView("calendar")}
          >
            <FiCalendar />
            Calendar
          </button>

          <button
            type="button"
            className="attendance-history__export"
            onClick={handleExport}
            disabled={!records.length}
          >
            <FiDownload />
            Export
          </button>
        </div>
      </div>

      {/* MONTH FILTER */}
      <div className="attendance-history__filters">
        <div className="attendance-history__date">
          <DatePicker
            mode="month"
            value={selectedMonth || ""}
            maxDate={effectiveMaxMonth}
            onChange={(value) => {
              onSelectMonth?.(value || "");
            }}
            placeholder="Select month"
          />
        </div>

        {isExplicitMonthSelection && (
          <button
            type="button"
            className="attendance-history__clear"
            onClick={() => onSelectMonth?.("")}
            title="Reset to default current month view (latest 10 records)"
          >
            <FiX />
            Reset
          </button>
        )}
      </div>

      {/* TABLE VIEW */}
      {view === "table" && (
        <div className="attendance-history__table-wrapper">
          <table className="attendance-history__table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Check In</th>
                <th>Break Period</th>
                <th>Check Out</th>
                <th>Working Hours</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan="7"
                    style={{
                      textAlign: "center",
                      padding: "30px",
                      color: "var(--color-text-muted)",
                    }}
                  >
                    Loading attendance records...
                  </td>
                </tr>
              ) : displayedRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan="7"
                    style={{
                      textAlign: "center",
                      padding: "30px",
                      color: "var(--color-text-muted)",
                    }}
                  >
                    No attendance records found for {selectedMonthLabel}.
                  </td>
                </tr>
              ) : (
                displayedRecords.map((record) => {
                  const statusKey = (record.status || "present").toLowerCase();

                  return (
                    <tr key={record.id || record.attendanceDate || record.date}>
                      <td>
                        <strong>{record.date}</strong>
                        {record.holidayName && (
                          <div className="attendance-history__holiday-name">
                            {record.holidayName}
                          </div>
                        )}
                      </td>

                      <td>{record.checkIn}</td>

                      <td>{record.breakPeriod}</td>

                      <td>
                        <span
                          className={
                            record.active
                              ? "attendance-history__active-time"
                              : ""
                          }
                        >
                          {record.checkOut}
                        </span>
                      </td>

                      <td>
                        <strong>{record.hours}</strong>
                      </td>

                      <td>
                        <span
                          className={`attendance-history__status attendance-history__status--${statusKey}`}
                        >
                          {record.status}
                        </span>
                      </td>

                      <td>
                        {record.id ? (
                          <button
                            type="button"
                            className="attendance-history__details"
                            onClick={() => onViewDetails?.(record)}
                          >
                            View Details
                          </button>
                        ) : (
                          <span className="attendance-history__no-action">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {view === "calendar" && (
        <div className="attendance-history__calendar">
          <div className="attendance-calendar__header">
            <div>
              <h3>
                {monthName} {calendarYear}
              </h3>
              <p>Daily attendance overview</p>
            </div>

            <div className="attendance-calendar__navigation">
              <button
                type="button"
                onClick={goToPreviousMonth}
                aria-label="Previous month"
              >
                <FiChevronLeft />
              </button>

              <button type="button" onClick={() => onSelectMonth?.("")}>
                This Month
              </button>

              <button
                type="button"
                onClick={goToNextMonth}
                disabled={!canGoNextMonth}
                aria-label="Next month"
              >
                <FiChevronRight />
              </button>
            </div>
          </div>

          <div className="attendance-calendar__weekdays">
            {WEEKDAYS.map((day) => (
              <div key={day.full} aria-label={day.full}>
                <span className="attendance-calendar__weekday-full">{day.full}</span>
                <span className="attendance-calendar__weekday-short" aria-hidden="true">
                  {day.short}
                </span>
              </div>
            ))}
          </div>

          <div className="attendance-calendar__grid">
            {calendarCells.map((day, index) => {
              if (!day) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="attendance-calendar__day attendance-calendar__day--empty"
                  />
                );
              }

              const record = getRecordForDate(day);
              const statusClass = getStatusClass(record);

              const dateString = `${calendarYear}-${String(
                calendarMonth + 1,
              ).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

              const isToday = dateString === todayStr;
              const isSelected = dateString === activeCalendarDate;

              return (
                <button
                  type="button"
                  key={dateString}
                  aria-label={`${formatReadableDate(dateString)}${
                    record ? ` - ${record.status || "Present"}` : ""
                  }${record?.hours ? ` (${record.hours})` : ""}`}
                  aria-pressed={isSelected}
                  className={`attendance-calendar__day ${
                    isToday ? "attendance-calendar__day--today" : ""
                  } ${
                    isSelected ? "attendance-calendar__day--selected" : ""
                  } ${
                    record ? `attendance-calendar__day--${statusClass}` : ""
                  }`}
                  onClick={() => {
                    if (isCompactCalendarViewport()) {
                      if (isSelected && record?.id) {
                        onViewDetails?.(record);
                      } else {
                        setSelectedCalendarDate(dateString);
                      }
                      return;
                    }
                    if (record?.id) {
                      onViewDetails?.(record);
                    }
                  }}
                >
                  <span className="attendance-calendar__date">{day}</span>

                  {record ? (
                    <>
                      <span
                        className={`attendance-calendar__dot attendance-calendar__dot--${statusClass}`}
                        aria-hidden="true"
                      />
                      <span
                        className={`attendance-calendar__status attendance-calendar__status--${statusClass}`}
                      >
                        {record.status || "Present"}
                      </span>

                      {record.hours && (
                        <span className="attendance-calendar__hours">
                          {record.hours}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="attendance-calendar__empty-label">—</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Mobile Selected Day Summary Card (shown <= 640px) */}
          <div className="attendance-calendar__mobile-detail">
            <div className="attendance-calendar__mobile-detail-top">
              <div>
                <span className="attendance-calendar__mobile-detail-eyebrow">
                  {activeCalendarDate === todayStr ? "Today" : "Selected Date"}
                </span>
                <h4>{formatReadableDate(activeCalendarDate)}</h4>
              </div>

              {activeCalendarRecord ? (
                <span
                  className={`attendance-calendar__status attendance-calendar__status--${getStatusClass(
                    activeCalendarRecord
                  )}`}
                >
                  {activeCalendarRecord.status || "Present"}
                </span>
              ) : (
                <span className="attendance-calendar__mobile-empty-badge">
                  No Record
                </span>
              )}
            </div>

            {activeCalendarRecord ? (
              <div className="attendance-calendar__mobile-detail-body">
                {activeCalendarRecord.holidayName && (
                  <p className="attendance-calendar__mobile-holiday">
                    {activeCalendarRecord.holidayName}
                  </p>
                )}

                <div className="attendance-calendar__mobile-metrics">
                  {activeCalendarRecord.checkIn && (
                    <div>
                      <span>Check In</span>
                      <strong>{activeCalendarRecord.checkIn}</strong>
                    </div>
                  )}
                  {activeCalendarRecord.checkOut && (
                    <div>
                      <span>Check Out</span>
                      <strong>{activeCalendarRecord.checkOut}</strong>
                    </div>
                  )}
                  {activeCalendarRecord.hours && (
                    <div>
                      <span>Working Hours</span>
                      <strong>{activeCalendarRecord.hours}</strong>
                    </div>
                  )}
                </div>

                {activeCalendarRecord.id && (
                  <button
                    type="button"
                    className="attendance-calendar__mobile-view-btn"
                    onClick={() => onViewDetails?.(activeCalendarRecord)}
                  >
                    View Full Details
                  </button>
                )}
              </div>
            ) : (
              <p className="attendance-calendar__mobile-no-data">
                No attendance logged for this date.
              </p>
            )}
          </div>

          <div className="attendance-calendar__legend">
            <span>
              <i className="attendance-calendar__legend-dot attendance-calendar__legend-dot--present" />
              Present
            </span>

            <span>
              <i className="attendance-calendar__legend-dot attendance-calendar__legend-dot--approved" />
              Approved
            </span>

            <span>
              <i className="attendance-calendar__legend-dot attendance-calendar__legend-dot--pending" />
              Pending
            </span>

            <span>
              <i className="attendance-calendar__legend-dot attendance-calendar__legend-dot--absent" />
              Absent
            </span>

            <span>
              <i className="attendance-calendar__legend-dot attendance-calendar__legend-dot--holiday" />
              Holiday
            </span>
          </div>
        </div>
      )}
    </section>
  );
};

export default AttendanceHistory;
