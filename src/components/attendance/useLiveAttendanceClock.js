import { useEffect, useState } from "react";

const toSeconds = (duration) => {
  const seconds = Number(duration);
  return Number.isFinite(seconds) ? Math.max(Math.floor(seconds), 0) : 0;
};

const useLiveAttendanceClock = ({
  workingDuration = 0,
  checkInAt = null,
  checkOutAt = null,
  status,
}) => {
  const baseWorkingSeconds = toSeconds(workingDuration);
  const hasActiveSession = Boolean(
    !checkOutAt &&
      (status === "WORKING" ||
        status === "ON_BREAK" ||
        (!status && checkInAt)),
  );
  const isWorking = !status
    ? Boolean(checkInAt && !checkOutAt)
    : status === "WORKING";

  const [clock, setClock] = useState(() => ({
    now: Date.now(),
    startedAt: 0,
    baseWorkingSeconds: null,
    checkInAt: null,
    checkOutAt: null,
    status: null,
  }));

  useEffect(() => {
    if (!hasActiveSession) {
      return undefined;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      setClock((current) => {
        const sameSession =
          current.baseWorkingSeconds === baseWorkingSeconds &&
          current.checkOutAt === checkOutAt &&
          current.status === status &&
          Boolean(current.startedAt);

        return {
          now,
          startedAt: sameSession ? current.startedAt : now - 1000,
          baseWorkingSeconds,
          checkInAt,
          checkOutAt,
          status,
        };
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [
    baseWorkingSeconds,
    checkInAt,
    checkOutAt,
    hasActiveSession,
    status,
  ]);

  const hasCurrentClock =
    hasActiveSession &&
    clock?.baseWorkingSeconds === baseWorkingSeconds &&
    clock?.checkOutAt === checkOutAt &&
    clock?.status === status &&
    Boolean(clock?.startedAt);
  const elapsedWorkingSeconds =
    hasCurrentClock && isWorking
      ? Math.max(
          Math.floor(
            (clock.now - (clock.startedAt ?? clock.now)) / 1000,
          ),
          0,
        )
      : 0;

  return {
    workingSeconds: baseWorkingSeconds + elapsedWorkingSeconds,
    currentTime: new Date(clock.now),
  };
};

export default useLiveAttendanceClock;
