import { useEffect, useRef } from "react";
import {
  pingFieldSalesLocation,
  toggleFieldSalesLocation,
  getTodayVisits,
} from "../services/api/fieldSalesAPI";
import { attendanceAPI } from "../services/api/attendanceAPI";

/**
 * Global Real-Time Web Tracking Hook for Field Sales Personnel
 *
 * Sends GPS heartbeat pings every 45 seconds while the salesperson
 * is on shift or has an active visit in progress, and notifies the backend
 * only when tracking status changes.
 */
export default function useFieldSalesWebTracker() {
  const lastPingTimeRef = useRef(0);
  const lastCoordsRef = useRef(null);
  const watchIdRef = useRef(null);
  const isPingingRef = useRef(false);
  const lastStatusCheckTimeRef = useRef(0);
  const isTrackingAllowedRef = useRef(false);
  const lastToggledStateRef = useRef(null);

  useEffect(() => {
    // 1. Resolve logged-in user from localStorage
    let storedUser = null;
    try {
      storedUser = JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return;
    }

    if (!storedUser || !storedUser.id) return;

    // Check if user is a Field Sales representative
    const role = String(storedUser.role || storedUser.designation || "").toUpperCase();
    const isManagerRole =
      role === "MANAGER" ||
      role.includes("MANAGER") ||
      role === "ADMIN" ||
      role === "OWNER";
    const isSalesPerson =
      !isManagerRole &&
      (role === "SALES_PERSON" ||
        role.includes("SALES") ||
        role === "MEMBER" ||
        storedUser.department === "Field Sales" ||
        Boolean(storedUser.is_sales_person) ||
        Boolean(storedUser.is_field_sales));

    if (!isSalesPerson) return;
    if (!navigator.geolocation) return;

    let isCancelled = false;

    // 2. Sender function: sends GPS ping on a 45-second cadence
    const sendLocationPing = async (latitude, longitude, accuracy) => {
      if (document.visibilityState === "hidden") return;
      const now = Date.now();
      // Enforce 45s debounce to keep backend write load low
      if (now - lastPingTimeRef.current < 45000) return;
      if (isPingingRef.current) return;

      isPingingRef.current = true;
      try {
        await pingFieldSalesLocation({
          latitude: Number(latitude),
          longitude: Number(longitude),
          accuracy: accuracy ? Math.round(accuracy) : 10,
          is_active_tracking: true,
          is_tracking: true,
        });
        lastPingTimeRef.current = now;
        lastCoordsRef.current = { latitude, longitude, accuracy };
      } catch (err) {
        console.warn("Real-time GPS ping error:", err?.message || err);
      } finally {
        isPingingRef.current = false;
      }
    };

    // 3. Check shift & visit status, then start tracking and send heartbeats
    const checkAndSyncTracking = async (forceStatusCheck = false) => {
      if (isCancelled) return;
      if (document.visibilityState === "hidden") return;
      try {
        const now = Date.now();
        // Check shift/attendance status only every 60s or when explicitly forced
        if (forceStatusCheck || now - lastStatusCheckTimeRef.current > 60000) {
          lastStatusCheckTimeRef.current = now;
          const res = await getTodayVisits().catch(() => null);
          const visits = Array.isArray(res) ? res : res?.data || res?.results || [];
          const hasActiveVisit = visits.some(
            (v) =>
              String(v.status || "").toUpperCase() === "IN_PROGRESS" ||
              (Boolean(v.check_in_time) && !v.check_out_time)
          );

          let isUserOnShift = false;
          try {
            const attRes = await attendanceAPI.getTodayAttendance().catch(() => null);
            const att = attRes?.data;
            if (att) {
              const status = String(att.status || "").toUpperCase();
              const rawCheckOut = att.checkOutAt || att.checkOut || att.check_out || null;
              const isActualCheckOut =
                Boolean(rawCheckOut) &&
                !["ACTIVE", "IN_PROGRESS", "IN PROGRESS", "—", "-", "NULL", "UNDEFINED"].includes(
                  String(rawCheckOut).trim().toUpperCase()
                );
              const hasCheckIn = Boolean(att.checkInAt || att.checkIn || att.check_in);
              isUserOnShift =
                (status === "WORKING" || status === "ON_BREAK" || status === "PRESENT" || status === "ACTIVE" || hasCheckIn) &&
                !isActualCheckOut;
            }
          } catch {
            // fallback
          }

          if (!isUserOnShift) {
            try {
              const userObj = JSON.parse(localStorage.getItem("user") || "{}");
              const rawCheckOut = userObj?.shiftCheckOut || userObj?.check_out_time || null;
              const isActualCheckOut =
                Boolean(rawCheckOut) &&
                !["ACTIVE", "IN_PROGRESS", "IN PROGRESS", "—", "-", "NULL", "UNDEFINED"].includes(
                  String(rawCheckOut).trim().toUpperCase()
                );
              isUserOnShift =
                (userObj?.attendance_status === "CHECKED_IN" ||
                  userObj?.shiftStatus === "WORKING" ||
                  userObj?.is_on_shift === true) &&
                !isActualCheckOut;
            } catch {
              // fallback
            }
          }

          isTrackingAllowedRef.current = hasActiveVisit || isUserOnShift;
        }

        const isTrackingAllowed = isTrackingAllowedRef.current;

        const syncTrackingToggle = (nextActive) => {
          if (lastToggledStateRef.current === nextActive) return;
          lastToggledStateRef.current = nextActive;
          toggleFieldSalesLocation(nextActive).catch(() => {
            lastToggledStateRef.current = null;
          });
        };

        if (!isTrackingAllowed) {
          if (watchIdRef.current !== null) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
          }
          syncTrackingToggle(false);
          return;
        }

        // Active tracking is enabled (only notify backend on state transition)
        syncTrackingToggle(true);

        // Start watcher if not running
        if (watchIdRef.current === null) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              if (!isCancelled) {
                sendLocationPing(
                  pos.coords.latitude,
                  pos.coords.longitude,
                  pos.coords.accuracy
                );
              }
            },
            (err) => console.warn("GPS lookup notice:", err?.message || err),
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
          );

          try {
            watchIdRef.current = navigator.geolocation.watchPosition(
              (pos) => {
                if (!isCancelled) {
                  sendLocationPing(
                    pos.coords.latitude,
                    pos.coords.longitude,
                    pos.coords.accuracy
                  );
                }
              },
              (err) => {
                if (err.code === 1 && lastToggledStateRef.current !== false) {
                  lastToggledStateRef.current = false;
                  toggleFieldSalesLocation(false).catch(() => {
                    lastToggledStateRef.current = null;
                  });
                }
              },
              { enableHighAccuracy: true, timeout: 15000, maximumAge: 3000 }
            );
          } catch (e) {
            console.warn("Could not start geolocation watcher:", e);
          }
        } else if (lastCoordsRef.current) {
          // Send 20-second heartbeat ping with current position (keeps status Active in real time even when stationary)
          sendLocationPing(
            lastCoordsRef.current.latitude,
            lastCoordsRef.current.longitude,
            lastCoordsRef.current.accuracy || 10
          );
        }
      } catch (err) {
        console.warn("Real-time tracking sync warning:", err?.message || err);
      }
    };

    // Run immediately and poll every 45 seconds for tracking sync
    void checkAndSyncTracking(true);
    const syncIntervalId = setInterval(() => checkAndSyncTracking(false), 45000);

    const onAttendanceSync = () => checkAndSyncTracking(true);
    window.addEventListener("ignite:attendance-sync", onAttendanceSync);

    return () => {
      isCancelled = true;
      clearInterval(syncIntervalId);
      window.removeEventListener("ignite:attendance-sync", onAttendanceSync);
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []);

  return null;
}