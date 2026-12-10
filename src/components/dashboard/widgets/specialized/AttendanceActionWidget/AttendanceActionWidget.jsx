import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Clock3, CircleCheck, Loader2, LogIn, LogOut } from "lucide-react";

import DashboardWidget from "../../../DashboardWidget/DashboardWidget";
import useLiveAttendanceClock from "../../../../attendance/useLiveAttendanceClock";
import { useNotification } from "../../../../../context/NotificationContext";
import { formatAttendanceTimeLabel } from "../../../../../utils/attendanceUtils";
import { extractApiError } from "../../../../../utils/apiErrorUtils";
import "./AttendanceActionWidget.css";

const STATUS_META = {
  NOT_STARTED: { label: "Not Checked In", tone: "idle" },
  WORKING: { label: "Currently Working", tone: "working" },
  ON_BREAK: { label: "On Break", tone: "break" },
  PENDING_APPROVAL: { label: "Pending Approval", tone: "pending" },
  APPROVED: { label: "Approved", tone: "approved" },
  REJECTED: { label: "Rejected", tone: "rejected" },
};

const formatWorkingTime = (seconds = 0) => {
  const totalSeconds = Math.max(0, Math.floor(seconds));

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainingSeconds = totalSeconds % 60;

  if (hours === 0) {
    return `${minutes}m ${remainingSeconds}s`;
  }

  return `${hours}h ${minutes}m ${remainingSeconds}s`;
};

const parseTimeToMinutes = (time) => {
  if (!time) {
    return null;
  }

  const match = time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);

  if (!match) {
    return null;
  }

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();

  if (meridiem) {
    if (meridiem === "AM" && hours === 12) {
      hours = 0;
    }

    if (meridiem === "PM" && hours !== 12) {
      hours += 12;
    }
  }

  return hours * 60 + minutes;
};

const getShiftDurationSeconds = (shift) => {
  const start = parseTimeToMinutes(shift?.shiftStart);
  const end = parseTimeToMinutes(shift?.shiftEnd);

  if (start === null || end === null) {
    return 0;
  }

  let durationMinutes = end - start;

  if (durationMinutes <= 0) {
    durationMinutes += 24 * 60;
  }

  return durationMinutes * 60;
};

const getProgressPercentage = (workingDuration, shiftDuration) => {
  if (!shiftDuration || !workingDuration) {
    return 0;
  }

  return Math.min(Math.max((workingDuration / shiftDuration) * 100, 0), 100);
};

const getAttendanceState = (attendance) => {
  if (attendance?.status === "ON_BREAK") {
    return "on-break";
  }

  if (!attendance?.checkInAt) {
    return "not-started";
  }

  if (attendance?.checkInAt && !attendance?.checkOutAt) {
    return "working";
  }

  if (attendance?.checkOutAt) {
    return "completed";
  }

  return "not-started";
};

const getStatusMeta = (attendance, attendanceState) => {
  const statusKey = String(attendance?.status || "").toUpperCase();
  if (STATUS_META[statusKey]) {
    return STATUS_META[statusKey];
  }
  if (attendanceState === "working") return STATUS_META.WORKING;
  if (attendanceState === "on-break") return STATUS_META.ON_BREAK;
  if (attendanceState === "completed") return STATUS_META.PENDING_APPROVAL;
  return STATUS_META.NOT_STARTED;
};

const AttendanceActionWidget = ({ data, loading }) => {
  const navigate = useNavigate();
  const { notify } = useNotification();
  const actionLockRef = useRef(false);

  const attendance = data?.attendance;
  const { workingSeconds } = useLiveAttendanceClock({
    workingDuration: attendance?.workingDuration,
    checkInAt: attendance?.checkInAt,
    checkOutAt: attendance?.checkOutAt,
    status: attendance?.status,
  });

  const { punchIn, punchOut, attendanceActionLoading } = data || {};

  const workingDuration = workingSeconds;

  const shiftDuration = getShiftDurationSeconds(attendance?.shift);

  const progressPercentage = getProgressPercentage(
    workingDuration,
    shiftDuration,
  );

  const attendanceState = getAttendanceState(attendance);

  const isWorking = attendanceState === "working";
  const isOnBreak = attendanceState === "on-break";
  const isCompleted = attendanceState === "completed";

  const statusMeta = getStatusMeta(attendance, attendanceState);

  const buttonLoading = Boolean(attendanceActionLoading);

  const buttonLabel = isWorking
    ? "Punch Out"
    : isOnBreak
      ? "On Break"
      : isCompleted
        ? "Attendance Completed"
        : "Punch In";

  const ButtonIcon = buttonLoading
    ? Loader2
    : isWorking || isOnBreak
      ? LogOut
      : isCompleted
        ? CircleCheck
        : LogIn;

  const checkInDisplay =
    attendance?.checkInTimeFormatted ||
    (attendance?.checkInAt
      ? formatAttendanceTimeLabel(attendance.checkInAt)
      : "--:--");

  const checkOutDisplay =
    attendance?.checkOutTimeFormatted ||
    (attendance?.checkOutAt
      ? formatAttendanceTimeLabel(attendance.checkOutAt)
      : null);

  const handleAttendanceAction = async () => {
    if (actionLockRef.current || buttonLoading || isCompleted || isOnBreak) {
      return;
    }

    actionLockRef.current = true;
    try {
      if (isWorking) {
        const res = await punchOut?.(workingDuration);
        notify.success(
          res?.message ||
            "Punched out successfully! Your attendance has been submitted.",
        );
      } else {
        const res = await punchIn?.();
        notify.success(res?.message || "Punched in successfully!");
      }
    } catch (err) {
      const fallback = isWorking
        ? "Failed to punch out. Please try again."
        : "Failed to punch in. Please try again.";
      const { generalError } = extractApiError(err);
      const errMsg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        generalError ||
        fallback;
      notify.error(errMsg);
    } finally {
      actionLockRef.current = false;
    }
  };

  return (
    <DashboardWidget
      title="Today's Attendance"
      action="View All"
      onAction={() => navigate("/attendance")}
      loading={loading}
      className="attendance-action-widget"
    >
      <div className="attendance-action">
        <div className="attendance-action__main">
          {/* Working Time Donut */}
          <div className="attendance-action__progress-area">
            <div
              className="attendance-action__donut"
              style={{
                "--attendance-progress": `${progressPercentage}%`,
              }}
            >
              <div className="attendance-action__donut-inner">
                <Clock3 size={14} />
                <strong>{formatWorkingTime(workingDuration)}</strong>
                <span>Worked</span>
              </div>
            </div>
          </div>

          {/* Status, Check-in & Shift / Check-out */}
          <div className="attendance-action__times">
            <div className="attendance-action__status-row">
              <span
                className={`attendance-action__status-badge attendance-action__status-badge--${statusMeta.tone}`}
              >
                <span className="attendance-action__status-dot" />
                {statusMeta.label}
              </span>
            </div>

            <div className="attendance-action__time-block">
              <span className="attendance-action__time-label">Checked In</span>
              <span className="attendance-action__time-value">
                {checkInDisplay}
              </span>
            </div>

            {isCompleted && checkOutDisplay ? (
              <div className="attendance-action__time-block">
                <span className="attendance-action__time-label">Checked Out</span>
                <span className="attendance-action__time-value">
                  {checkOutDisplay}
                </span>
              </div>
            ) : attendance?.shift?.shiftStart && attendance?.shift?.shiftEnd ? (
              <div className="attendance-action__time-block">
                <span className="attendance-action__time-label">Shift</span>
                <span className="attendance-action__time-value">
                  {attendance.shift.shiftStart} – {attendance.shift.shiftEnd}
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Main Action Button */}
        <button
          type="button"
          className={`attendance-action__button ${
            isWorking || isOnBreak ? "attendance-action__button--out" : ""
          } ${isCompleted ? "attendance-action__button--completed" : ""} ${
            buttonLoading ? "attendance-action__button--loading" : ""
          }`}
          disabled={buttonLoading || isCompleted || isOnBreak}
          aria-busy={buttonLoading}
          title={
            isOnBreak
              ? "Please end your break on the Attendance page before punching out"
              : undefined
          }
          onClick={handleAttendanceAction}
        >
          <ButtonIcon
            size={15}
            className={buttonLoading ? "attendance-action__spinner" : undefined}
          />
          <span>{buttonLabel}</span>
          {buttonLoading && (
            <span className="attendance-action__sync-label">Syncing...</span>
          )}
        </button>
      </div>
    </DashboardWidget>
  );
};

export default AttendanceActionWidget;
