import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { FiCalendar } from "react-icons/fi";

import AttendanceActionCard from "../../components/attendance/AttendanceActionCard/AttendanceActionCard";
import TodayPunchLog from "../../components/attendance/TodayPunchLog/TodayPunchLog";
import AttendanceStats from "../../components/attendance/AttendanceStats/AttendanceStats";
import AttendanceHistory from "../../components/attendance/AttendanceHistory/AttendanceHistory";
import AttendanceDetailModal from "../../components/attendance/AttendanceDetailModal/AttendanceDetailModal";
import EmployeeAttendance from "../../components/attendance/EmployeeAttendance/EmployeeAttendance";
import PendingAttendanceApprovals from "../../components/attendance/PendingAttendanceApprovals/PendingAttendanceApprovals";
import Modal from "../../components/common/Modal/Modal";
import Button from "../../components/common/Button/Button";
import IgniteLoader from "../../components/common/IgniteLoader/IgniteLoader";

import {
  canApproveAttendance,
  canViewEmployeeAttendance,
} from "../../utils/permissionUtils";
import { attendanceAPI } from "../../services/api/attendanceAPI";
import { useNotification } from "../../context/NotificationContext";
import {
  buildOptimisticPunchInAttendance,
  buildOptimisticPunchOutAttendance,
  calculateMonthlyAttendanceStats,
  filterAttendanceRecordsByMonth,
  getCurrentMonthString,
  getHistoryRangeForMonth,
  getLocalTodayString,
  getQuickDeviceLocationPayload,
  mergeServerAttendanceData,
  warmDeviceLocationCache,
} from "../../utils/attendanceUtils";
import "./Attendance.css";

const STATUS_LABELS = {
  NOT_STARTED: "Not Checked In",
  WORKING: "Currently Working",
  ON_BREAK: "On Break",
  PENDING_APPROVAL: "Pending Approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

const Attendance = () => {
  // Permission resolution
  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);

  const rawRole = String(user.role || "").toUpperCase();
  const isAdminOrOwner =
    rawRole === "OWNER" ||
    rawRole === "ADMIN" ||
    rawRole === "ADMINISTRATOR" ||
    user.is_superuser === true;

  const userPermissions = Array.isArray(user.permissions)
    ? user.permissions
    : [];

  const canViewEmployees =
    isAdminOrOwner ||
    userPermissions.includes("*") ||
    canViewEmployeeAttendance(user);

  const canApprove = canApproveAttendance(user);

  // Tab State: 'my' | 'employees' | 'pending'
  const [activeTab, setActiveTab] = useState("my");
  const [pendingCount, setPendingCount] = useState(0);

  const effectiveTab = (activeTab === "pending" && canApprove)
    ? "pending"
    : (activeTab === "employees" && canViewEmployees)
    ? "employees"
    : "my";

  // Initial fetch of pending approvals count for authorized approver
  useEffect(() => {
    if (canApprove) {
      attendanceAPI
        .getPendingAttendanceApprovals()
        .then((res) => {
          if (res?.success && Array.isArray(res.data)) {
            setPendingCount(res.data.length);
          }
        })
        .catch(() => {});
    }
  }, [canApprove]);

  // Today's attendance state
  const [todayData, setTodayData] = useState(null);
  const [loadingToday, setLoadingToday] = useState(true);

  // History & monthly stats state
  // Empty selectedMonth = default ongoing-month view (latest 10 table rows);
  // non-empty YYYY-MM = explicit month selection (all rows of that month).
  // Use backend business date (4:00 AM boundary) when resolved so midnight-03:59 AM on the 1st aligns with backend.
  const currentMonth = todayData?.attendanceDate?.slice(0, 7) || getCurrentMonthString();
  const [selectedMonth, setSelectedMonth] = useState("");
  const effectiveMonth = selectedMonth || currentMonth;
  const [historyRecords, setHistoryRecords] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const latestHistoryRequestRef = useRef(0);
  const todayBusinessDateRef = useRef(null);

  const statsData = useMemo(
    () => calculateMonthlyAttendanceStats(historyRecords),
    [historyRecords]
  );

  // Action loading state
  const [actionLoading, setActionLoading] = useState(false);
  const actionInFlightRef = useRef(false);
  const todayDataRef = useRef(todayData);
  useEffect(() => {
    todayDataRef.current = todayData;
  }, [todayData]);

  useEffect(() => {
    warmDeviceLocationCache();
  }, []);

  // Modals state
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    type: null, // 'punch-in' | 'start-break' | 'end-break' | 'punch-out'
    title: "",
    description: "",
    confirmText: "Confirm",
    confirmVariant: "primary",
    onConfirm: null,
  });

  const [detailModal, setDetailModal] = useState({
    open: false,
    attendanceId: null,
    data: null,
  });

  const { showNotification } = useNotification();

  const showToast = useCallback((message, type = "success") => {
    showNotification({ type, message });
  }, [showNotification]);

  // Fetch today's attendance state
  const fetchTodayAttendance = useCallback(async () => {
    try {
      setLoadingToday(true);
      const res = await attendanceAPI.getTodayAttendance();
      if (res?.data) {
        setTodayData(res.data);
        if (res.data.attendanceDate) {
          todayBusinessDateRef.current = res.data.attendanceDate;
        }
      }
    } catch (err) {
      console.error("Failed to fetch today's attendance", err);
      const msg = err.response?.data?.message || "Failed to load today's attendance.";
      showToast(msg, "error");
    } finally {
      setLoadingToday(false);
    }
  }, [showToast]);

  // Fetch attendance history & filter strictly to selected calendar month
  const fetchHistory = useCallback(async (monthStr) => {
    const targetMonth = monthStr || getCurrentMonthString();
    const requestId = ++latestHistoryRequestRef.current;

    try {
      setLoadingHistory(true);
      const refToday = todayBusinessDateRef.current || getLocalTodayString();
      const range = getHistoryRangeForMonth(targetMonth, refToday);
      const res = await attendanceAPI.getAttendanceHistory(range);

      if (requestId !== latestHistoryRequestRef.current) {
        return;
      }

      const rawRecords = Array.isArray(res?.data) ? res.data : [];
      const monthFiltered = filterAttendanceRecordsByMonth(
        rawRecords,
        targetMonth,
        todayBusinessDateRef.current || getLocalTodayString()
      );
      setHistoryRecords(monthFiltered);
    } catch (err) {
      if (requestId === latestHistoryRequestRef.current) {
        console.error("Failed to fetch attendance history", err);
        setHistoryRecords([]);
      }
    } finally {
      if (requestId === latestHistoryRequestRef.current) {
        setLoadingHistory(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        fetchTodayAttendance();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchTodayAttendance]);

  useEffect(() => {
    if (loadingToday) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        fetchHistory(effectiveMonth);
      }
    });
    return () => {
      active = false;
    };
  }, [fetchHistory, effectiveMonth, loadingToday]);

  // Handle month selection or reset to default view without duplicate API calls
  const handleSelectMonth = useCallback((month) => {
    const next = month || "";
    setSelectedMonth((prev) => (prev === next ? prev : next));
  }, []);

  if (loadingToday) {
    return <IgniteLoader text="Loading attendance..." />;
  }

  // ==========================================
  // CONFIRMATION & API ACTION HANDLERS
  // ==========================================

  // Step 1: Punch In Flow
  const handleRequestPunchIn = () => {
    setConfirmModal({
      open: true,
      type: "punch-in",
      title: "Start Work Session?",
      description: "Are you sure you want to punch in and start your work session?",
      confirmText: "Confirm Punch In",
      confirmVariant: "primary",
      onConfirm: executePunchIn,
    });
  };

  const executePunchIn = async () => {
    if (actionInFlightRef.current) return;
    actionInFlightRef.current = true;
    const previousTodayData = todayDataRef.current;
    const optimistic = buildOptimisticPunchInAttendance(previousTodayData);

    setTodayData(optimistic);
    setActionLoading(true);
    setConfirmModal((prev) => ({ ...prev, open: false }));

    try {
      const gps = await getQuickDeviceLocationPayload();
      const res = await attendanceAPI.punchIn(gps);
      if (res?.data) {
        setTodayData(mergeServerAttendanceData(previousTodayData, res.data));
      }
      window.dispatchEvent(new CustomEvent("ignite:attendance-sync"));
      showToast(res?.message || "Work session started successfully!", "success");
      fetchHistory(effectiveMonth);
    } catch (err) {
      setTodayData(previousTodayData);
      const msg = err.response?.data?.message || "Failed to punch in. Please try again.";
      showToast(msg, "error");
    } finally {
      actionInFlightRef.current = false;
      setActionLoading(false);
    }
  };

  // Step 2: Start Break Flow
  const handleRequestStartBreak = () => {
    setConfirmModal({
      open: true,
      type: "start-break",
      title: "Start Break?",
      description: "Are you sure you want to start your break?",
      confirmText: "Start Break",
      confirmVariant: "primary",
      onConfirm: executeStartBreak,
    });
  };

  const executeStartBreak = async () => {
    if (actionInFlightRef.current) return;
    actionInFlightRef.current = true;
    const previousTodayData = todayDataRef.current;
    setTodayData((prev) =>
      prev
        ? {
            ...prev,
            status: "ON_BREAK",
            currentBreak: {
              ...(prev.currentBreak || {}),
              breakStartAt: new Date().toISOString(),
            },
          }
        : prev
    );
    setActionLoading(true);
    setConfirmModal((prev) => ({ ...prev, open: false }));

    try {
      const res = await attendanceAPI.startBreak();
      if (res?.data) {
        setTodayData(mergeServerAttendanceData(previousTodayData, res.data));
      }
      showToast(res?.message || "Break started. Enjoy your break!", "success");
      fetchHistory(effectiveMonth);
    } catch (err) {
      setTodayData(previousTodayData);
      const msg = err.response?.data?.message || "Failed to start break.";
      showToast(msg, "error");
    } finally {
      actionInFlightRef.current = false;
      setActionLoading(false);
    }
  };

  // Step 3: End Break Flow
  const handleRequestEndBreak = () => {
    setConfirmModal({
      open: true,
      type: "end-break",
      title: "End Break?",
      description: "Are you sure you want to end your break and resume working?",
      confirmText: "End Break",
      confirmVariant: "primary",
      onConfirm: executeEndBreak,
    });
  };

  const executeEndBreak = async () => {
    if (actionInFlightRef.current) return;
    actionInFlightRef.current = true;
    const previousTodayData = todayDataRef.current;
    setTodayData((prev) =>
      prev
        ? {
            ...prev,
            status: "WORKING",
            currentBreak: null,
          }
        : prev
    );
    setActionLoading(true);
    setConfirmModal((prev) => ({ ...prev, open: false }));

    try {
      const res = await attendanceAPI.endBreak();
      if (res?.data) {
        setTodayData(mergeServerAttendanceData(previousTodayData, res.data));
      }
      showToast(res?.message || "Break ended. Resumed working session.", "success");
      fetchHistory(effectiveMonth);
    } catch (err) {
      setTodayData(previousTodayData);
      const msg = err.response?.data?.message || "Failed to end break.";
      showToast(msg, "error");
    } finally {
      actionInFlightRef.current = false;
      setActionLoading(false);
    }
  };

  // Step 4: Punch Out Flow
  const handleRequestPunchOut = () => {
    if (todayData?.status === "ON_BREAK") {
      showToast("You are currently on break. Please end your break before punching out.", "error");
      return;
    }

    setConfirmModal({
      open: true,
      type: "punch-out",
      title: "Punch Out?",
      description:
        "Are you sure you want to punch out for today? After punching out, you cannot punch in again until the next attendance day starts at 4:00 AM.",
      confirmText: "Confirm Punch Out",
      confirmVariant: "danger",
      onConfirm: executePunchOut,
    });
  };

  const executePunchOut = async () => {
    if (actionInFlightRef.current) return;
    actionInFlightRef.current = true;
    const previousTodayData = todayDataRef.current;
    const optimistic = buildOptimisticPunchOutAttendance(previousTodayData);

    setTodayData(optimistic);
    setActionLoading(true);
    setConfirmModal((prev) => ({ ...prev, open: false }));

    try {
      const gps = await getQuickDeviceLocationPayload();
      const res = await attendanceAPI.punchOut(gps);
      if (res?.data) {
        setTodayData(mergeServerAttendanceData(previousTodayData, res.data));
      }
      window.dispatchEvent(new CustomEvent("ignite:attendance-sync"));
      showToast(
        res?.message || "Successfully punched out! Your attendance has been submitted for approval.",
        "success"
      );
      fetchHistory(effectiveMonth);
    } catch (err) {
      setTodayData(previousTodayData);
      const msg = err.response?.data?.message || "Failed to punch out.";
      showToast(msg, "error");
    } finally {
      actionInFlightRef.current = false;
      setActionLoading(false);
    }
  };

  // Handle View Details Modal
  const handleOpenDetails = (record) => {
    setDetailModal({
      open: true,
      attendanceId: record.id,
      data: record,
    });
  };

  // Formatted current date
  const today = new Date();
  const formattedDate = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(today);

  const currentStatus = todayData?.status || "NOT_STARTED";
  const statusLabel = STATUS_LABELS[currentStatus] || "Not Checked In";

  return (
    <main className="attendance-page">
      {/* HEADER */}
      <header className="attendance-page__header">
        <div>
          <span className="attendance-page__eyebrow">ATTENDANCE</span>
          <h1>{effectiveTab === "my" ? "My Attendance" : effectiveTab === "pending" ? "Pending Attendance Approvals" : "Employee Attendance"}</h1>
          <p>
            {effectiveTab === "my"
              ? "Track your daily attendance, working hours and punch activity."
              : effectiveTab === "pending"
              ? "Review and approve pending employee attendance requests."
              : "Monitor company-wide employee attendance, live status, and approvals."}
          </p>
        </div>

        <div className="attendance-page__header-actions">
          <div className="attendance-page__date">
            <FiCalendar />
            <span>{formattedDate}</span>
          </div>

          {effectiveTab === "my" && (
            <div className="attendance-page__status">
              <span />
              {statusLabel}
            </div>
          )}
        </div>
      </header>

      {/* SUB-NAVIGATION TABS (Rendered if user has employee view or approval permission) */}
      {(canViewEmployees || canApprove) && (
        <div className="attendance-page__nav-tabs">
          <button
            type="button"
            className={`attendance-page__nav-tab ${effectiveTab === "my" ? "active" : ""}`}
            onClick={() => setActiveTab("my")}
          >
            My Attendance
          </button>
          {canViewEmployees && (
            <button
              type="button"
              className={`attendance-page__nav-tab ${effectiveTab === "employees" ? "active" : ""}`}
              onClick={() => setActiveTab("employees")}
            >
              Employee Attendance
            </button>
          )}
          {canApprove && (
            <button
              type="button"
              className={`attendance-page__nav-tab ${effectiveTab === "pending" ? "active" : ""}`}
              onClick={() => setActiveTab("pending")}
            >
              Pending Approvals
              {pendingCount > 0 && (
                <span className="attendance-page__tab-badge">{pendingCount}</span>
              )}
            </button>
          )}
        </div>
      )}

      {/* TAB 1: MY ATTENDANCE CONTENT */}
      {effectiveTab === "my" && (
        <>
          {/* HERO SECTION */}
          <section className="attendance-page__hero">
            <AttendanceActionCard
              status={currentStatus}
              checkInTime={todayData?.checkInAt}
              workedSeconds={todayData?.workingDuration || 0}
              breakSeconds={todayData?.totalBreakDuration || 0}
              currentBreak={todayData?.currentBreak}
              shiftStart={todayData?.shift?.shiftStart || "10:00 AM"}
              shiftEnd={todayData?.shift?.shiftEnd || "07:00 PM"}
              targetSeconds={todayData?.shift?.targetSeconds || 28800}
              onCheckIn={handleRequestPunchIn}
              onCheckOut={handleRequestPunchOut}
              onStartBreak={handleRequestStartBreak}
              onEndBreak={handleRequestEndBreak}
              loading={actionLoading}
            />

            <TodayPunchLog
              status={currentStatus}
              checkInTime={todayData?.checkInAt}
              checkOutTime={todayData?.checkOutAt}
              timeline={todayData?.timeline || []}
              shiftEnd={todayData?.shift?.shiftEnd || "07:00 PM"}
              location="Office HQ"
            />
          </section>

          {/* STATS SECTION */}
          <AttendanceStats stats={statsData} />

          {/* HISTORY TABLE & CALENDAR */}
          <AttendanceHistory
            records={historyRecords}
            selectedMonth={selectedMonth}
            effectiveMonth={effectiveMonth}
            maxMonth={todayData?.attendanceDate?.slice(0, 7) || currentMonth}
            onSelectMonth={handleSelectMonth}
            onViewDetails={handleOpenDetails}
            loading={loadingHistory}
          />
        </>
      )}

      {/* TAB 2: EMPLOYEE ATTENDANCE CONTENT */}
      {effectiveTab === "employees" && canViewEmployees && (
        <EmployeeAttendance
          onShowToast={showToast}
          onOpenPendingApprovals={canApprove ? () => setActiveTab("pending") : undefined}
          pendingCount={pendingCount}
        />
      )}

      {/* TAB 3: PENDING ATTENDANCE APPROVALS CONTENT */}
      {effectiveTab === "pending" && canApprove && (
        <PendingAttendanceApprovals
          onShowToast={showToast}
          onPendingCountChange={setPendingCount}
          onRefreshParent={() => {
            fetchTodayAttendance();
            fetchHistory(effectiveMonth);
          }}
        />
      )}

      {/* CONFIRMATION MODAL */}
      <Modal
        open={confirmModal.open}
        onClose={() => setConfirmModal((prev) => ({ ...prev, open: false }))}
        title={confirmModal.title}
        description={confirmModal.description}
        size="small"
        footer={
          <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", width: "100%" }}>
            <Button
              variant="secondary"
              onClick={() => setConfirmModal((prev) => ({ ...prev, open: false }))}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button
              variant={confirmModal.confirmVariant}
              onClick={confirmModal.onConfirm}
              loading={actionLoading}
            >
              {confirmModal.confirmText}
            </Button>
          </div>
        }
      />

      {/* ATTENDANCE DETAIL MODAL */}
      <AttendanceDetailModal
        open={detailModal.open}
        attendanceId={detailModal.attendanceId}
        initialData={detailModal.data}
        onClose={() => setDetailModal({ open: false, attendanceId: null, data: null })}
      />
    </main>
  );
};

export default Attendance;