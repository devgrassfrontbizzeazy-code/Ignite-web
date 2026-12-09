import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  List,
  Search,
  Sun,
} from "lucide-react";

import Button from "../../components/common/Button/Button";
import IgniteLoader from "../../components/common/IgniteLoader/IgniteLoader";
import PageHeader from "../../components/common/PageHeader/PageHeader";
import StatCard from "../../components/common/StatCard/StatCard";
import HolidayTable from "../../components/holidays/HolidayTable/HolidayTable";
import HolidayForm from "../../components/holidays/HolidayForm/HolidayForm";
import HolidayCalendar from "../../components/holidays/HolidayCalendar/HolidayCalendar";
import HolidayImportModal from "../../components/holidays/HolidayImportModal/HolidayImportModal";
import ConfirmModal from "../../components/common/ConfirmModal/ConfirmModal";

import { canCreateHolidays } from "../../utils/permissionUtils";
import holidayAPI from "../../services/api/holidayAPI";
import { getCachedApiData, hasCachedApiData } from "../../services/api/axios";
import { useNotification } from "../../context/NotificationContext";

import "../../styles/variables.css";
import "../../styles/global.css";
import "./Holidays.css";

const getYearFromDate = (date) => {
  if (!date) return null;

  const match = String(date).match(/^(\d{4})/);

  return match ? Number(match[1]) : null;
};

const formatHolidayDate = (date) => {
  const holidayDate = new Date(`${date}T00:00:00`);

  return holidayDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const normalizeHoliday = (holiday) => ({
  ...holiday,

  name:
    holiday.name ||
    holiday.holiday_name ||
    holiday.holidayName ||
    "",

  type:
    holiday.holidayTypeLabel ||
    holiday.holiday_type_label ||
    holiday.holiday_type ||
    holiday.holidayType ||
    "",

  description: holiday.description || "",

  recurringEveryYear:
    holiday.recurring_every_year ??
    holiday.recurringEveryYear ??
    false,
});

const Holidays = () => {
  const { notify } = useNotification();
  const [holidays, setHolidays] = useState(() => {
    const cached = getCachedApiData("/holidays/", { year: 2026 });
    if (cached) {
      const holidayData = Array.isArray(cached) ? cached : (Array.isArray(cached?.data) ? cached.data : []);
      return holidayData.map(normalizeHoliday);
    }
    return [];
  });
  const [loading, setLoading] = useState(() => !hasCachedApiData("/holidays/", { year: 2026 }));
  const [importing, setImporting] = useState(false);

  const [selectedYear, setSelectedYear] = useState(2026);
  const [selectedType, setSelectedType] = useState("All Types");
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState("list");

  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState(null);

  const [deleteModal, setDeleteModal] = useState({
    open: false,
    holiday: null,
    loading: false,
  });

  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();

    return [currentYear - 1, currentYear, currentYear + 1];
  }, []);

  const latestFetchRequestRef = useRef(0);

  const fetchHolidays = useCallback(
    async (isManualRefresh = false, targetYear = selectedYear) => {
      const requestId = ++latestFetchRequestRef.current;
      try {
        if (isManualRefresh || !hasCachedApiData("/holidays/", { year: targetYear })) {
          setLoading(true);
        }

        const response = await holidayAPI.getHolidays({
          year: targetYear,
        });

        if (requestId !== latestFetchRequestRef.current) return;

        const holidayData = Array.isArray(response)
          ? response
          : Array.isArray(response?.data)
            ? response.data
            : [];

        setHolidays(holidayData.map(normalizeHoliday));
      } catch (error) {
        if (requestId !== latestFetchRequestRef.current) return;
        console.error("Failed to fetch holidays:", error);
        notify.error("Failed to load holidays. Please try again.");
        setHolidays([]);
      } finally {
        if (requestId === latestFetchRequestRef.current) {
          setLoading(false);
        }
      }
    },
    [selectedYear, notify],
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        const hasCachedYear = hasCachedApiData("/holidays/", { year: selectedYear });
        if (hasCachedYear) {
          const cached = getCachedApiData("/holidays/", { year: selectedYear });
          const holidayData = Array.isArray(cached)
            ? cached
            : Array.isArray(cached?.data)
              ? cached.data
              : [];
          setHolidays(holidayData.map(normalizeHoliday));
          setLoading(false);
        }
        fetchHolidays(!hasCachedYear, selectedYear);
      }
    });
    return () => {
      active = false;
    };
  }, [fetchHolidays, selectedYear]);

  const holidayTypes = useMemo(() => {
    return [
      "All Types",
      ...new Set(
        holidays
          .map((holiday) => holiday.type)
          .filter(Boolean),
      ),
    ];
  }, [holidays]);

  const yearHolidays = useMemo(() => {
    return holidays.filter(
      (holiday) =>
        getYearFromDate(holiday.date) === selectedYear,
    );
  }, [holidays, selectedYear]);

  const filteredHolidays = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return yearHolidays
      .filter((holiday) => {
        if (selectedType === "All Types") {
          return true;
        }

        return holiday.type === selectedType;
      })
      .filter((holiday) => {
        if (!normalizedSearch) {
          return true;
        }

        return (
          holiday.name
            .toLowerCase()
            .includes(normalizedSearch) ||
          holiday.type
            .toLowerCase()
            .includes(normalizedSearch) ||
          holiday.description
            .toLowerCase()
            .includes(normalizedSearch)
        );
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [yearHolidays, selectedType, searchTerm]);

  const stats = useMemo(() => {
    const today = new Date();

    today.setHours(0, 0, 0, 0);

    const upcoming = yearHolidays.filter((holiday) => {
      const holidayDate = new Date(
        `${holiday.date}T00:00:00`,
      );

      return holidayDate >= today;
    });

    const publicHolidays = yearHolidays.filter(
      (holiday) =>
        holiday.holiday_type === "PUBLIC_HOLIDAY" ||
        holiday.type === "Public Holiday",
    );

    const optionalHolidays = yearHolidays.filter(
      (holiday) =>
        holiday.holiday_type === "OPTIONAL_HOLIDAY" ||
        holiday.type === "Optional Holiday",
    );

    return {
      total: yearHolidays.length,
      upcoming: upcoming.length,
      public: publicHolidays.length,
      optional: optionalHolidays.length,
    };
  }, [yearHolidays]);

  const holidayStats = [
    {
      label: "Total Holidays",
      value: stats.total,
      description: `Configured for ${selectedYear}`,
      icon: CalendarDays,
      variant: "blue",
    },
    {
      label: "Upcoming Holidays",
      value: stats.upcoming,
      description: `Remaining in ${selectedYear}`,
      icon: Sun,
      variant: "emerald",
    },
    {
      label: "Public Holidays",
      value: stats.public,
      description: "Public holidays",
      icon: CheckCircle2,
      variant: "gold",
    },
    {
      label: "Optional Holidays",
      value: stats.optional,
      description: "Employee-selectable holidays",
      icon: CalendarDays,
      variant: "teal",
    },
  ];

  const handleOpenAdd = () => {
    setEditingHoliday(null);
    setShowForm(true);
  };

  const handleEdit = (holiday) => {
    setEditingHoliday(holiday);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingHoliday(null);
  };

  const handleSave = async (holidayData) => {
    try {
      if (editingHoliday) {
        const response = await holidayAPI.updateHoliday(
          editingHoliday.id,
          holidayData,
        );

        const updatedHoliday =
          response?.data || response;

        setHolidays((current) =>
          current.map((holiday) =>
            holiday.id === editingHoliday.id
              ? normalizeHoliday(updatedHoliday)
              : holiday,
          ),
        );
        notify.success("Holiday updated successfully.");
      } else {
        const response =
          await holidayAPI.createHoliday(holidayData);

        const createdHoliday =
          response?.data || response;

        setHolidays((current) => [
          ...current,
          normalizeHoliday(createdHoliday),
        ]);
        notify.success("Holiday created successfully.");
      }

      handleCloseForm();
    } catch (error) {
      console.error("Failed to save holiday:", error);

      const backendMessage =
        error?.response?.data?.message ||
        error?.response?.data?.detail ||
        error?.response?.data?.error;

      notify.error(
        backendMessage ||
        "Failed to save holiday. Please try again.",
      );
    }
  };

  const handleDeleteClick = (holidayId) => {
    const holiday = holidays.find(
      (item) => item.id === holidayId,
    );

    if (!holiday) return;

    setDeleteModal({
      open: true,
      holiday,
      loading: false,
    });
  };

  const handleConfirmDelete = async () => {
    const holiday = deleteModal.holiday;
    if (!holiday) return;

    try {
      setDeleteModal((prev) => ({ ...prev, loading: true }));

      await holidayAPI.deleteHoliday(holiday.id);

      setHolidays((current) =>
        current.filter(
          (item) => item.id !== holiday.id,
        ),
      );

      setDeleteModal({ open: false, holiday: null, loading: false });
      notify.success(`Holiday "${holiday.name}" deleted successfully.`);
    } catch (error) {
      console.error("Failed to delete holiday:", error);

      const backendMessage =
        error?.response?.data?.message ||
        error?.response?.data?.detail ||
        error?.response?.data?.error;

      setDeleteModal((prev) => ({ ...prev, loading: false }));
      notify.error(
        backendMessage ||
        "Failed to delete holiday. Please try again.",
      );
    }
  };

  const handleImport = async (importedHolidays) => {
    if (
      importing ||
      !Array.isArray(importedHolidays) ||
      !importedHolidays.length
    ) {
      return;
    }

    try {
      setImporting(true);

      await Promise.all(
        importedHolidays.map((holiday) =>
          holidayAPI.createHoliday({
            name: holiday.name.trim(),
            date: holiday.date,
            holiday_type:
              holiday.holiday_type ||
              "PUBLIC_HOLIDAY",
            description:
              holiday.description?.trim() || "",
            recurring_every_year:
              holiday.recurring_every_year ?? false,
          }),
        ),
      );

      setShowImport(false);
      await fetchHolidays(false);

      setSearchTerm("");
      setSelectedType("All Types");
      notify.success("Holidays imported successfully.");
    } catch (error) {
      console.error("Failed to import holidays:", error);

      const backendMessage =
        error?.response?.data?.message ||
        error?.response?.data?.detail ||
        error?.response?.data?.error;

      notify.error(
        backendMessage ||
        "Failed to import holidays. Please try again.",
      );
    } finally {
      setImporting(false);
    }
  };

  const handleYearChange = (year) => {
    setSelectedYear(year);
    setSearchTerm("");
    setSelectedType("All Types");
  };

  if (loading) {
    return <IgniteLoader text="Loading holidays..." />;
  }

  return (
    <div className="holidays-page">
      <PageHeader
        eyebrow="Organization"
        title="Holiday Configuration"
        description="Manage your company's holidays and yearly holiday calendar."
        action={
          canCreateHolidays() ? (
            <div className="holidays-header-actions">
              <Button
                variant="secondary"
                onClick={() => setShowImport(true)}
              >
                Import CSV
              </Button>

              <Button
                variant="primary"
                onClick={handleOpenAdd}
              >
                + Add Holiday
              </Button>
            </div>
          ) : null
        }
      />

      <div className="stats-grid stats-grid--4">
        {holidayStats.map((stat) => {
          const Icon = stat.icon;

          return (
            <StatCard
              key={stat.label}
              title={stat.label}
              value={stat.value}
              description={stat.description}
              icon={
                <Icon
                  size={18}
                  strokeWidth={2}
                />
              }
              variant={stat.variant}
            />
          );
        })}
      </div>

      <section className="holidays-section">
        <div className="holidays-section-header">
          <div className="holidays-section-heading">
            <h2>Holiday Calendar</h2>

            <p>
              Configure the holidays observed by your
              organization.
            </p>
          </div>

          <div className="holidays-section-controls">
            <div className="holidays-year-control">
              <label htmlFor="holiday-year">
                Year
              </label>

              <div className="holidays-select-wrapper">
                <select
                  id="holiday-year"
                  value={selectedYear}
                  onChange={(event) =>
                    handleYearChange(
                      Number(event.target.value),
                    )
                  }
                >
                  {years.map((year) => (
                    <option
                      key={year}
                      value={year}
                    >
                      {year}
                    </option>
                  ))}
                </select>

                <ChevronDown size={14} />
              </div>
            </div>

            <div className="holidays-filter-wrapper">
              <select
                value={selectedType}
                onChange={(event) =>
                  setSelectedType(event.target.value)
                }
                aria-label="Filter by holiday type"
              >
                {holidayTypes.map((type) => (
                  <option
                    key={type}
                    value={type}
                  >
                    {type}
                  </option>
                ))}
              </select>

              <ChevronDown size={14} />
            </div>

            <div className="holidays-search">
              <Search
                size={15}
                strokeWidth={2}
              />

              <input
                type="text"
                placeholder="Search holidays..."
                value={searchTerm}
                onChange={(event) =>
                  setSearchTerm(event.target.value)
                }
              />
            </div>

            <div className="holidays-view-toggle">
              <button
                type="button"
                className={
                  viewMode === "list"
                    ? "active"
                    : ""
                }
                onClick={() =>
                  setViewMode("list")
                }
                aria-label="List view"
                title="List view"
              >
                <List
                  size={15}
                  strokeWidth={2}
                />
              </button>

              <button
                type="button"
                className={
                  viewMode === "calendar"
                    ? "active"
                    : ""
                }
                onClick={() =>
                  setViewMode("calendar")
                }
                aria-label="Calendar view"
                title="Calendar view"
              >
                <CalendarDays
                  size={15}
                  strokeWidth={2}
                />
              </button>
            </div>
          </div>
        </div>

        {viewMode === "list" ? (
          <HolidayTable
            holidays={filteredHolidays.map(
              (holiday) => ({
                ...holiday,
                date: formatHolidayDate(
                  holiday.date,
                ),
              }),
            )}
            onEdit={(holiday) => {
              const originalHoliday =
                holidays.find(
                  (item) =>
                    item.id === holiday.id,
                );

              if (originalHoliday) {
                handleEdit(originalHoliday);
              }
            }}
            onDelete={handleDeleteClick}
          />
        ) : (
          <HolidayCalendar
            holidays={filteredHolidays}
            selectedYear={selectedYear}
            onYearChange={handleYearChange}
          />
        )}
      </section>

      {showImport && (
        <HolidayImportModal
          existingHolidays={holidays}
          onImport={handleImport}
          onClose={() =>
            setShowImport(false)
          }
        />
      )}

      {showForm && (
        <HolidayForm
          holiday={editingHoliday}
          onSave={handleSave}
          onClose={handleCloseForm}
        />
      )}

      {deleteModal.open && (
        <ConfirmModal
          open={deleteModal.open}
          onClose={() => setDeleteModal({ open: false, holiday: null, loading: false })}
          onConfirm={handleConfirmDelete}
          title="Delete Holiday?"
          itemName={deleteModal.holiday?.name}
          confirmText="Delete"
          loading={deleteModal.loading}
        />
      )}
    </div>
  );
};

export default Holidays;
