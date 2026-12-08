import { useState, useEffect, useCallback } from "react";
import {
    CalendarDays,
    Wallet,
    Save,
    RotateCcw,
    CheckCircle2,
    Plus,
    Pencil,
    Search,
    X,
    Power,
    AlertCircle,
    RefreshCw,
    Clock,
} from "lucide-react";
import PageHeader from "../../../components/common/PageHeader/PageHeader";
import Button from "../../../components/common/Button/Button";
import PayrollWorkflowNav from "../../../components/account/PayrollWorkflowNav";
import { useNotification } from "../../../context/NotificationContext";
import {
    canCreatePayroll,
    canUpdatePayroll,
} from "../../../utils/permissionUtils";
import {
    getPayrollSettings,
    createPayrollSettings,
    patchPayrollSettings,
    getSalaryComponents,
    createSalaryComponent,
    patchSalaryComponent,
    unwrapList,
} from "../../../services/api/accountAPI";
import "./PayrollSettings.css";

const DEFAULT_SETTINGS = {
    payrollCycle: "Monthly",
    payrollDay: "28",
    financialYear: "April–March",
    currency: "INR",
    lwpCalculationBasis: "CALENDAR_DAYS",
    lwpDeductionComponent: "GROSS",
    includeUnexcusedAbsentAsLwp: true,
    considerHalfDayAttendance: true,
    sandwichRuleEnabled: false,
    minHoursFullDay: "8.0",
    minHoursHalfDay: "4.0",
    leaveEncashmentEnabled: false,
    encashmentSalaryComponent: "BASIC_ONLY",
    encashmentCalculationBasis: "FIXED_30",
    maxEncashmentDaysPerYear: "",
};

const normalizeFinancialYear = (fy) => {
    if (!fy) return "April–March";
    const cleaned = String(fy).toLowerCase();
    if (cleaned.includes("jan")) return "January–December";
    return "April–March";
};

const normalizeCurrency = (curr) => {
    if (!curr) return "INR";
    const cleaned = String(curr).toUpperCase();
    for (const c of ["INR", "USD", "GBP", "EUR", "AED"]) {
        if (cleaned.includes(c)) return c;
    }
    return "INR";
};

const mapTypeToBackend = (type) => {
    switch (type) {
        case "earning":
            return "EARNING";
        case "employee_deduction":
            return "DEDUCTION";
        case "employer_contribution":
            return "EMPLOYER_CONTRIBUTION";
        default:
            return "EARNING";
    }
};

const mapTypeFromBackend = (type) => {
    const norm = String(type || "").toUpperCase();
    if (norm === "EARNING") return "earning";
    if (norm === "DEDUCTION") return "employee_deduction";
    if (norm === "EMPLOYER_CONTRIBUTION") return "employer_contribution";
    return "earning";
};

const mapMethodToBackend = (method) => {
    const norm = String(method || "").trim().toUpperCase();
    if (["PERCENTAGE", "SLAB", "PER_DAY", "MANUAL", "FIXED"].includes(norm)) {
        return norm;
    }
    return "FIXED";
};

const mapMethodFromBackend = (method) => {
    const norm = String(method || "").trim().toUpperCase();
    if (norm === "PERCENTAGE") return "percentage";
    if (norm === "SLAB") return "slab";
    if (norm === "PER_DAY") return "per_day";
    if (norm === "MANUAL") return "manual";
    return "fixed";
};

const isAdvancedComponentConfig = (rawMethod, config = {}) => {
    const methodNorm = String(rawMethod || "FIXED").toUpperCase();
    if (!["FIXED", "PERCENTAGE"].includes(methodNorm)) {
        return true;
    }
    const bases = Array.isArray(config?.base_components)
        ? config.base_components.map((b) => String(b || "").toUpperCase()).filter(Boolean)
        : [];
    if (methodNorm === "PERCENTAGE") {
        if (bases.length > 1) return true;
        if (bases.length === 1 && !["BASIC", "GROSS"].includes(bases[0])) return true;
        const legacyBasis = String(config?.salaryBasis || config?.base_component || "").toUpperCase();
        if (legacyBasis && !["BASIC", "GROSS"].includes(legacyBasis)) return true;
    }
    const allowedBasicKeys = new Set(["base_components", "salaryBasis", "base_component", "percentage", "is_balancing"]);
    return Object.keys(config || {}).some((k) => !allowedBasicKeys.has(k));
};

const formatAdvancedSummary = (component) => {
    const method = String(component.rawCalculationMethod || "FIXED").toUpperCase();
    const cfg = component.calculationConfig || {};
    if (method === "SLAB") {
        const slabs = Array.isArray(cfg.slabs) ? cfg.slabs.length : 0;
        const base = String(cfg.base_component || "GROSS").toUpperCase();
        return `Slab calculation on ${base}${slabs ? ` (${slabs} tier${slabs === 1 ? "" : "s"})` : ""}`;
    }
    if (method === "PER_DAY") {
        return cfg.custom_rate != null ? `Per-Day rate (${cfg.custom_rate}/day)` : "Per-Day prorated calculation";
    }
    if (method === "MANUAL") {
        return "Manual payroll entry";
    }
    if (method === "PERCENTAGE") {
        const bases = Array.isArray(cfg.base_components) && cfg.base_components.length > 0
            ? cfg.base_components.join(" + ")
            : (component.calculationBasis || "BASIC");
        return `Custom percentage basis (${bases})`;
    }
    return "Advanced backend configuration";
};

const normalizeComponent = (item) => {
    const config = item.calculation_config || {};
    const type = mapTypeFromBackend(item.component_type || item.type);
    const rawCalculationMethod = String(item.calculation_method || item.calculationMethod || "FIXED").toUpperCase();
    const legacyBasis = String(config.salaryBasis || config.base_component || item.calculationBasis || "BASIC").toUpperCase();
    const configuredBases = Array.isArray(config.base_components) ? config.base_components : [];
    const rawBasis = String(configuredBases[0] || legacyBasis || "BASIC").toUpperCase();
    const basisDisplay = configuredBases.length > 1
        ? configuredBases.join(" + ")
        : rawBasis;
    const isAdvanced = isAdvancedComponentConfig(rawCalculationMethod, config);

    return {
        id: item.id,
        name: item.name || "",
        code: item.code || "",
        type,
        rawCalculationMethod,
        calculationMethod: mapMethodFromBackend(rawCalculationMethod),
        calculationBasis: basisDisplay,
        baseComponents: configuredBases,
        value: item.default_value != null ? Number(item.default_value) : item.value || 0,
        calculationConfig: config,
        isAdvanced,
        includeInGross: item.include_in_gross ?? item.includeInGross ?? (type === "earning"),
        includeInCtc: item.include_in_ctc ?? item.includeInCtc ?? (type !== "employee_deduction"),
        isBalancing: Boolean(item.is_balancing ?? item.isBalancing ?? config.is_balancing ?? false),
        active: item.is_active ?? item.active ?? true,
    };
};

const EMPTY_COMPONENT_FORM = {
    name: "",
    code: "",
    type: "earning",
    rawCalculationMethod: "FIXED",
    calculationMethod: "fixed",
    calculationBasis: "GROSS",
    value: "0",
    calculationConfig: {},
    isAdvanced: false,
    includeInGross: true,
    includeInCtc: true,
    isBalancing: false,
    active: true,
};

const normalizeSettingsFromApi = (data, fallback = DEFAULT_SETTINGS) => {
    if (!data) return { ...fallback };
    return {
        payrollCycle: data.payroll_cycle || data.payrollCycle || "Monthly",
        payrollDay: (data.payroll_day ?? data.payrollDay) != null ? String(data.payroll_day ?? data.payrollDay) : "28",
        financialYear: normalizeFinancialYear(data.financial_year || data.financialYear),
        currency: normalizeCurrency(data.currency),
        lwpCalculationBasis: data.lwp_calculation_basis || data.lwpCalculationBasis || "CALENDAR_DAYS",
        lwpDeductionComponent: data.lwp_deduction_component || data.lwpDeductionComponent || "GROSS",
        includeUnexcusedAbsentAsLwp: (data.include_unexcused_absent_as_lwp ?? data.includeUnexcusedAbsentAsLwp) ?? true,
        considerHalfDayAttendance: (data.consider_half_day_attendance ?? data.considerHalfDayAttendance) ?? true,
        sandwichRuleEnabled: (data.sandwich_rule_enabled ?? data.sandwichRuleEnabled) ?? false,
        minHoursFullDay: String((data.min_hours_full_day ?? data.minHoursFullDay) ?? "8.0"),
        minHoursHalfDay: String((data.min_hours_half_day ?? data.minHoursHalfDay) ?? "4.0"),
        leaveEncashmentEnabled: Boolean(data.leave_encashment_enabled ?? data.leaveEncashmentEnabled ?? false),
        encashmentSalaryComponent: data.encashment_salary_component || data.encashmentSalaryComponent || "BASIC_ONLY",
        encashmentCalculationBasis: data.encashment_calculation_basis || data.encashmentCalculationBasis || "FIXED_30",
        maxEncashmentDaysPerYear: (data.max_encashment_days_per_year ?? data.maxEncashmentDaysPerYear) != null
            ? String(data.max_encashment_days_per_year ?? data.maxEncashmentDaysPerYear)
            : "",
        configured: Boolean(data.configured ?? data.is_configured),
        is_configured: Boolean(data.configured ?? data.is_configured),
    };
};

export default function PayrollSettings() {
    const { showNotification } = useNotification();
    const notify = (type, message) => showNotification({ type, message });

    const [settings, setSettings] = useState(DEFAULT_SETTINGS);
    const [settingsLoading, setSettingsLoading] = useState(true);
    const [settingsSaving, setSettingsSaving] = useState(false);
    const [settingsError, setSettingsError] = useState("");
    const [saved, setSaved] = useState(false);
    const [lastSaved, setLastSaved] = useState("");

    const [components, setComponents] = useState([]);
    const [componentsLoading, setComponentsLoading] = useState(true);
    const [componentsError, setComponentsError] = useState("");

    const [componentModalOpen, setComponentModalOpen] = useState(false);
    const [editingComponentId, setEditingComponentId] = useState(null);
    const [componentForm, setComponentForm] = useState(EMPTY_COMPONENT_FORM);
    const [componentSearch, setComponentSearch] = useState("");
    const [componentTypeFilter, setComponentTypeFilter] = useState("all");
    const [componentError, setComponentError] = useState("");
    const [componentSaving, setComponentSaving] = useState(false);

    // Fetch payroll settings from backend
    const loadSettings = useCallback(async (forceFresh = false) => {
        setSettingsLoading(true);
        setSettingsError("");
        try {
            const response = await getPayrollSettings(forceFresh ? { skipCache: true } : {});
            const data = response?.data ?? response;
            setSettings(normalizeSettingsFromApi(data));
        } catch (error) {
            console.error("Failed to load payroll settings from API:", error);
            if (error?.response?.status === 404) {
                setSettings({ ...DEFAULT_SETTINGS });
                setSettingsError("");
            } else {
                setSettingsError(
                    error?.response?.data?.error ||
                    error?.response?.data?.detail ||
                    error?.response?.data?.message ||
                    "Could not load payroll settings from the server."
                );
            }
        } finally {
            setSettingsLoading(false);
        }
    }, []);

    // Fetch salary components from backend
    const loadComponents = useCallback(async (forceFresh = false) => {
        setComponentsLoading(true);
        setComponentsError("");
        try {
            const response = await getSalaryComponents({}, forceFresh ? { skipCache: true } : {});
            const list = unwrapList(response);
            setComponents(list.map(normalizeComponent));
        } catch (error) {
            console.error("Failed to load salary components from API:", error);
            if (error?.response?.status === 404) {
                setComponents([]);
                setComponentsError("");
            } else {
                setComponentsError(
                    error?.response?.data?.error ||
                    error?.response?.data?.detail ||
                    error?.response?.data?.message ||
                    "Could not fetch salary components from server."
                );
                setComponents([]);
            }
        } finally {
            setComponentsLoading(false);
        }
    }, []);

    useEffect(() => {
        void Promise.resolve().then(() =>
            Promise.all([loadSettings(), loadComponents()])
        );
    }, [loadSettings, loadComponents]);

    const openComponentModal = (component = null) => {
        setComponentError("");
        if (component) {
            setEditingComponentId(component.id);
            setComponentForm({
                ...EMPTY_COMPONENT_FORM,
                ...component,
                value: String(component.value ?? 0),
            });
        } else {
            setEditingComponentId(null);
            setComponentForm({ ...EMPTY_COMPONENT_FORM });
        }
        setComponentModalOpen(true);
    };

    const closeComponentModal = () => {
        setComponentModalOpen(false);
        setEditingComponentId(null);
        setComponentForm({ ...EMPTY_COMPONENT_FORM });
        setComponentError("");
    };

    const updateComponentField = (field, value) => {
        setComponentForm((current) => {
            const next = { ...current, [field]: value };
            if (field === "type" && !editingComponentId) {
                next.includeInGross = value === "earning";
                next.includeInCtc = value !== "employee_deduction";
                if (value !== "earning") {
                    next.isBalancing = false;
                }
            }
            if (field === "type" && value !== "earning") {
                next.includeInGross = false;
                next.isBalancing = false;
            }
            return next;
        });
        setComponentError("");
    };

    const saveComponent = async (event) => {
        event.preventDefault();
        const name = componentForm.name.trim();

        if (!name) {
            setComponentError("Component name is required.");
            return;
        }

        const duplicateName = components.some(
            (item) =>
                item.name.trim().toLowerCase() === name.toLowerCase() &&
                item.id !== editingComponentId
        );
        if (duplicateName) {
            setComponentError("A salary component with this name already exists.");
            return;
        }

        const existingComponent = editingComponentId != null
            ? components.find((c) => c.id === editingComponentId)
            : null;
        const preservedValue = Number(existingComponent?.value ?? 0);
        const safeValue = Number.isFinite(preservedValue) && preservedValue >= 0 ? preservedValue : 0;

        const preserveAdvanced = Boolean(existingComponent?.isAdvanced);
        const backendMethod = preserveAdvanced
            ? existingComponent.rawCalculationMethod
            : mapMethodToBackend(componentForm.calculationMethod);

        let calculationConfig = {};
        if (preserveAdvanced) {
            calculationConfig = existingComponent.calculationConfig || {};
        } else if (componentForm.calculationMethod === "percentage") {
            const baseCode = componentForm.calculationBasis === "GROSS" ? "GROSS" : "BASIC";
            calculationConfig = {
                base_components: [baseCode],
            };
        }

        const generatedCode = (
            existingComponent?.code?.trim() ||
            componentForm.code?.trim() ||
            name.toUpperCase().replace(/[^A-Z0-9]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "").slice(0, 50)
        ).toUpperCase();

        const payload = {
            name,
            code: generatedCode,
            component_type: mapTypeToBackend(componentForm.type),
            calculation_method: backendMethod,
            default_value: String(safeValue),
            include_in_gross: componentForm.type === "earning" ? Boolean(componentForm.includeInGross) : false,
            include_in_ctc: Boolean(componentForm.includeInCtc),
            is_balancing: componentForm.type === "earning" ? Boolean(componentForm.isBalancing) : false,
            is_active: componentForm.active,
            calculation_config: calculationConfig,
        };

        setComponentSaving(true);
        setComponentError("");

        try {
            if (editingComponentId !== null && editingComponentId !== undefined) {
                const res = await patchSalaryComponent(editingComponentId, payload);
                const updated = normalizeComponent(res?.data || res);
                setComponents((curr) =>
                    curr.map((c) => (c.id === editingComponentId ? updated : c))
                );
            } else {
                const res = await createSalaryComponent(payload);
                const created = normalizeComponent(res?.data || res);
                setComponents((curr) => [
                    ...curr.filter((c) => c.id !== editingComponentId),
                    created,
                ]);
            }
            closeComponentModal();
            notify("success", editingComponentId !== null
                ? "Salary component updated."
                : "Salary component created.");
            await loadComponents(true);
        } catch (error) {
            console.error("Failed to save salary component:", error);
            const msg =
                error?.response?.data?.detail ||
                error?.response?.data?.message ||
                (error?.response?.data
                    ? Object.entries(error.response.data)
                        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(" ") : v}`)
                        .join("; ")
                    : null) ||
                "Unable to save salary component to backend.";
            setComponentError(msg);
        } finally {
            setComponentSaving(false);
        }
    };

    const toggleComponentStatus = async (componentId) => {
        const target = components.find((c) => c.id === componentId);
        if (!target) return;

        const nextActive = !target.active;

        try {
            await patchSalaryComponent(componentId, { is_active: nextActive });
            notify("success", "Salary component status updated.");
            await loadComponents(true);
        } catch (err) {
            console.error("Failed to toggle component status:", err);
            setComponentsError("Unable to update component status on server.");
        }
    };


    const filteredComponents = components.filter((component) => {
        const query = componentSearch.trim().toLowerCase();
        const matchesSearch = !query || component.name.toLowerCase().includes(query);
        const matchesType =
            componentTypeFilter === "all" || component.type === componentTypeFilter;
        return matchesSearch && matchesType;
    });

    const componentTypeLabel = (type) =>
        ({
            earning: "Earning",
            employee_deduction: "Employee deduction",
            employer_contribution: "Employer contribution",
        })[type] || type;

    const updateSetting = (key, value) => {
        setSettings((current) => ({ ...current, [key]: value }));
        setSaved(false);
    };

    const handleSave = async (event) => {
        event.preventDefault();
        setSettingsSaving(true);
        setSettingsError("");

        const payload = {
            payroll_cycle: settings.payrollCycle,
            payroll_day: Number(settings.payrollDay) || 28,
            financial_year: settings.financialYear,
            currency: settings.currency,
            lwp_calculation_basis: settings.lwpCalculationBasis,
            lwp_deduction_component: settings.lwpDeductionComponent,
            include_unexcused_absent_as_lwp: Boolean(settings.includeUnexcusedAbsentAsLwp),
            consider_half_day_attendance: Boolean(settings.considerHalfDayAttendance),
            sandwich_rule_enabled: Boolean(settings.sandwichRuleEnabled),
            min_hours_full_day: parseFloat(settings.minHoursFullDay) || 8.0,
            min_hours_half_day: parseFloat(settings.minHoursHalfDay) || 4.0,
            leave_encashment_enabled: Boolean(settings.leaveEncashmentEnabled),
            encashment_salary_component: settings.encashmentSalaryComponent || "BASIC_ONLY",
            encashment_calculation_basis: settings.encashmentCalculationBasis || "FIXED_30",
            max_encashment_days_per_year: settings.maxEncashmentDaysPerYear !== "" ? Number(settings.maxEncashmentDaysPerYear) : null,
        };

        try {
            let res;
            try {
                res = await patchPayrollSettings(payload);
            } catch (err) {
                if (err?.response?.status === 404) {
                    res = await createPayrollSettings(payload);
                } else {
                    throw err;
                }
            }

            const updatedData = res?.data ?? res ?? {};
            const savedSettings = {
                ...normalizeSettingsFromApi(updatedData, settings),
                configured: true,
                is_configured: true,
            };

            setSettings(savedSettings);
            setSaved(true);
            window.dispatchEvent(
                new CustomEvent("ignite:payroll-settings-updated", {
                    detail: savedSettings,
                })
            );
            notify("success", "Payroll settings saved.");
            setLastSaved(
                new Date().toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                })
            );
        } catch (error) {
            console.error("Failed to save payroll settings:", error);
            setSaved(false);
            const data = error?.response?.data;
            const fieldMsg =
                data && typeof data === "object"
                    ? Object.entries(data)
                        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(" ") : v}`)
                        .join("; ")
                    : "";
            const msg =
                data?.detail ||
                data?.message ||
                data?.error ||
                fieldMsg ||
                "Failed to save payroll settings to backend.";
            setSettingsError(msg);
        } finally {
            setSettingsSaving(false);
        }
    };

    const handleReset = () => {
        const confirmed = window.confirm(
            "Reset all payroll settings to their default values?"
        );
        if (!confirmed) return;
        setSettings({ ...DEFAULT_SETTINGS });
        setSaved(false);
    };

    return (
        <div className="payroll-settings-page">
            <PageHeader
                eyebrow="ACCOUNT"
                title="Payroll Settings"
                description="Configure payroll defaults, salary components, and payslip preferences."
                action={
                    canUpdatePayroll() ? (
                        <div className="payroll-settings-header-actions">
                            <Button
                                variant="secondary"
                                onClick={handleReset}
                                disabled={settingsLoading || settingsSaving}
                            >
                                <RotateCcw size={16} />
                                Reset defaults
                            </Button>
                            <Button
                                type="submit"
                                form="payroll-settings-form"
                                loading={settingsSaving}
                                disabled={settingsLoading || settingsSaving}
                            >
                                <Save size={16} />
                                {settingsSaving ? "Saving..." : "Save settings"}
                            </Button>
                        </div>
                    ) : null
                }
            />

            <PayrollWorkflowNav />

            {saved && (
                <div className="payroll-settings-success" role="status">
                    <CheckCircle2 size={18} />
                    <div>
                        <strong>Settings saved successfully</strong>
                        <span>
                            Saved to backend database{lastSaved ? ` · ${lastSaved}` : ""}.
                        </span>
                    </div>
                </div>
            )}

            {settingsError && (
                <div className="payroll-settings-error-banner" role="alert" style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.75rem",
                    padding: "0.875rem 1rem",
                    borderRadius: "8px",
                    background: "rgba(239, 68, 68, 0.1)",
                    border: "1px solid rgba(239, 68, 68, 0.3)",
                    color: "#ef4444",
                    marginBottom: "1.25rem",
                }}>
                    <AlertCircle size={18} />
                    <span>{settingsError}</span>
                </div>
            )}

            <form id="payroll-settings-form" onSubmit={handleSave}>
                <section className="payroll-settings-card">
                    <div className="payroll-settings-card-heading">
                        <div className="payroll-settings-icon">
                            <CalendarDays size={20} />
                        </div>
                        <div>
                            <h2>Payroll cycle</h2>
                            <p>Set the default payroll period and financial year.</p>
                        </div>
                    </div>

                    {settingsLoading ? (
                        <p style={{ padding: "1rem", color: "var(--text-muted, #64748b)" }}>
                            Loading settings...
                        </p>
                    ) : (
                        <div className="payroll-settings-fields">
                            <div className="payroll-settings-field">
                                <label htmlFor="payrollCycle">Payroll frequency</label>
                                <select
                                    id="payrollCycle"
                                    value={settings.payrollCycle}
                                    onChange={(e) =>
                                        updateSetting("payrollCycle", e.target.value)
                                    }
                                >
                                    <option value="Monthly">Monthly</option>
                                    <option value="Bi-weekly">Bi-weekly</option>
                                    <option value="Weekly">Weekly</option>
                                </select>
                                <small>Configured payroll processing frequency.</small>
                            </div>

                            <div className="payroll-settings-field">
                                <label htmlFor="payrollDay">Default payroll day</label>
                                <select
                                    id="payrollDay"
                                    value={settings.payrollDay}
                                    onChange={(e) =>
                                        updateSetting("payrollDay", e.target.value)
                                    }
                                >
                                    {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                                        <option key={day} value={String(day)}>
                                            {day}
                                            {day === 1
                                                ? "st"
                                                : day === 2
                                                    ? "nd"
                                                    : day === 3
                                                        ? "rd"
                                                        : "th"}{" "}
                                            of the month
                                        </option>
                                    ))}
                                </select>
                                <small>Default day of month for payroll processing.</small>
                            </div>

                            <div className="payroll-settings-field">
                                <label htmlFor="financialYear">Financial year</label>
                                <select
                                    id="financialYear"
                                    value={settings.financialYear}
                                    onChange={(e) =>
                                        updateSetting("financialYear", e.target.value)
                                    }
                                >
                                    <option value="April–March">April – March</option>
                                    <option value="January–December">January – December</option>
                                </select>
                            </div>

                            <div className="payroll-settings-field">
                                <label htmlFor="currency">Payroll currency</label>
                                <select
                                    id="currency"
                                    value={settings.currency}
                                    onChange={(e) => updateSetting("currency", e.target.value)}
                                >
                                    <option value="INR">INR – Indian Rupee (₹)</option>
                                    <option value="USD">USD – US Dollar ($)</option>
                                    <option value="GBP">GBP – British Pound (£)</option>
                                    <option value="EUR">EUR – Euro (€)</option>
                                    <option value="AED">AED – UAE Dirham (AED)</option>
                                </select>
                                <small>Company default payroll currency.</small>
                            </div>
                        </div>
                    )}
                </section>

                <details className="payroll-settings-card lwp-settings-card payroll-settings-advanced">
                    <summary className="payroll-settings-card-heading" style={{ cursor: "pointer", listStyle: "none" }}>
                        <div className="payroll-settings-icon">
                            <Clock size={20} />
                        </div>
                        <div style={{ flex: 1 }}>
                            <h2>Attendance, LWP &amp; Leave Encashment Policy (Optional)</h2>
                            <p>Click to expand and configure unpaid leave deductions, attendance thresholds, and leave encashment rules.</p>
                        </div>
                    </summary>

                    {settingsLoading ? (
                        <p style={{ padding: "1rem", color: "var(--text-muted, #64748b)" }}>
                            Loading settings...
                        </p>
                    ) : (
                        <div className="payroll-settings-fields">
                            <div className="payroll-settings-field">
                                <label htmlFor="lwpCalculationBasis">LWP Calculation Divisor Basis</label>
                                <select
                                    id="lwpCalculationBasis"
                                    value={settings.lwpCalculationBasis}
                                    onChange={(e) =>
                                        updateSetting("lwpCalculationBasis", e.target.value)
                                    }
                                >
                                    <option value="CALENDAR_DAYS">Calendar Days in Month (e.g. 28, 30, 31)</option>
                                    <option value="WORKING_DAYS">Actual Working Days (Excluding Weekends & Holidays)</option>
                                    <option value="FIXED_30">Fixed 30 Days Basis</option>
                                    <option value="FIXED_26">Fixed 26 Days Basis (Standard Corporate 6-Day/26-Day)</option>
                                </select>
                                <small>Per-day salary rate divisor for calculating LWP deductions.</small>
                            </div>

                            <div className="payroll-settings-field">
                                <label htmlFor="lwpDeductionComponent">LWP Deduction Salary Base</label>
                                <select
                                    id="lwpDeductionComponent"
                                    value={settings.lwpDeductionComponent}
                                    onChange={(e) =>
                                        updateSetting("lwpDeductionComponent", e.target.value)
                                    }
                                >
                                    <option value="GROSS">Gross Monthly Salary (All Earnings)</option>
                                    <option value="BASIC_ONLY">Basic Salary Only</option>
                                </select>
                                <small>Base component used to determine the per-day deduction amount.</small>
                            </div>

                            <div className="payroll-settings-field">
                                <label htmlFor="minHoursFullDay">Minimum Hours for Full Day</label>
                                <input
                                    id="minHoursFullDay"
                                    type="number"
                                    min="1"
                                    max="24"
                                    step="0.5"
                                    value={settings.minHoursFullDay}
                                    onChange={(e) =>
                                        updateSetting("minHoursFullDay", e.target.value)
                                    }
                                />
                                <small>Minimum work hours recorded to count as a full payable day.</small>
                            </div>

                            <div className="payroll-settings-field">
                                <label htmlFor="minHoursHalfDay">Minimum Hours for Half Day</label>
                                <input
                                    id="minHoursHalfDay"
                                    type="number"
                                    min="0.5"
                                    max="12"
                                    step="0.5"
                                    value={settings.minHoursHalfDay}
                                    onChange={(e) =>
                                        updateSetting("minHoursHalfDay", e.target.value)
                                    }
                                />
                                <small>Minimum work hours recorded to count as 0.5 payable day.</small>
                            </div>

                            <div className="payroll-settings-field" style={{ gridColumn: "1 / -1" }}>
                                <label style={{ marginBottom: "6px" }}>Attendance Policy & Deduction Toggles</label>
                                <div className="lwp-toggles-container">
                                    <label className="lwp-toggle-label">
                                        <input
                                            type="checkbox"
                                            checked={settings.includeUnexcusedAbsentAsLwp}
                                            onChange={(e) =>
                                                updateSetting("includeUnexcusedAbsentAsLwp", e.target.checked)
                                            }
                                        />
                                        <div>
                                            <strong>Include Unexcused Absences as LWP</strong>
                                            <span>Unapproved or missing attendance entries will automatically be treated as Leave Without Pay in payroll calculations.</span>
                                        </div>
                                    </label>

                                    <label className="lwp-toggle-label">
                                        <input
                                            type="checkbox"
                                            checked={settings.considerHalfDayAttendance}
                                            onChange={(e) =>
                                                updateSetting("considerHalfDayAttendance", e.target.checked)
                                            }
                                        />
                                        <div>
                                            <strong>Consider Half-Day Attendance</strong>
                                            <span>When employee working hours meet half-day threshold, credit 0.5 payable days (and 0.5 LWP if unapproved).</span>
                                        </div>
                                    </label>

                                    <label className="lwp-toggle-label">
                                        <input
                                            type="checkbox"
                                            checked={settings.sandwichRuleEnabled}
                                            onChange={(e) =>
                                                updateSetting("sandwichRuleEnabled", e.target.checked)
                                            }
                                        />
                                        <div>
                                            <strong>Apply Sandwich Rule for Weekends & Holidays</strong>
                                            <span>If an employee is absent on both sides of a weekend or public holiday, intervening off-days are deducted as unpaid leave.</span>
                                        </div>
                                    </label>

                                    <label className="lwp-toggle-label">
                                        <input
                                            type="checkbox"
                                            checked={settings.leaveEncashmentEnabled}
                                            onChange={(e) =>
                                                updateSetting("leaveEncashmentEnabled", e.target.checked)
                                            }
                                        />
                                        <div>
                                            <strong>Enable Paid Leave Encashment in Payroll</strong>
                                            <span>Allow accountants to opt in and encash eligible unused paid leave days during payroll processing.</span>
                                        </div>
                                    </label>
                                </div>
                            </div>

                            {settings.leaveEncashmentEnabled && (
                                <>
                                    <div className="payroll-settings-field">
                                        <label htmlFor="encashmentSalaryComponent">Leave Encashment Daily Rate Base</label>
                                        <select
                                            id="encashmentSalaryComponent"
                                            value={settings.encashmentSalaryComponent}
                                            onChange={(e) =>
                                                updateSetting("encashmentSalaryComponent", e.target.value)
                                            }
                                        >
                                            <option value="BASIC_ONLY">Basic Salary Only</option>
                                            <option value="GROSS">Gross Monthly Salary</option>
                                        </select>
                                        <small>Salary base divided by divisor to calculate per-day encashment payout.</small>
                                    </div>

                                    <div className="payroll-settings-field">
                                        <label htmlFor="encashmentCalculationBasis">Leave Encashment Divisor Basis</label>
                                        <select
                                            id="encashmentCalculationBasis"
                                            value={settings.encashmentCalculationBasis}
                                            onChange={(e) =>
                                                updateSetting("encashmentCalculationBasis", e.target.value)
                                            }
                                        >
                                            <option value="FIXED_30">Fixed 30 Days</option>
                                            <option value="FIXED_26">Fixed 26 Days</option>
                                            <option value="CALENDAR_DAYS">Calendar Days in Month</option>
                                            <option value="WORKING_DAYS">Actual Working Days</option>
                                        </select>
                                        <small>Daily divisor applied when calculating paid leave encashment.</small>
                                    </div>

                                    <div className="payroll-settings-field">
                                        <label htmlFor="maxEncashmentDaysPerYear">Max Encashment Days Per Year (Optional)</label>
                                        <input
                                            id="maxEncashmentDaysPerYear"
                                            type="number"
                                            min="0"
                                            step="0.5"
                                            placeholder="Unlimited unused paid leave"
                                            value={settings.maxEncashmentDaysPerYear}
                                            onChange={(e) =>
                                                updateSetting("maxEncashmentDaysPerYear", e.target.value)
                                            }
                                        />
                                        <small>Leave blank to allow encashing any remaining eligible paid leave balance.</small>
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </details>

                <section className="payroll-settings-card salary-components-card">
                    <div className="payroll-settings-card-heading salary-components-heading">
                        <div className="payroll-settings-icon">
                            <Wallet size={20} />
                        </div>

                        <div>
                            <h2>Salary components</h2>
                            <p>
                                Define reusable earning, deduction, and employer contribution components. Amounts and percentages are configured per Salary Structure.
                            </p>
                        </div>

                        {canCreatePayroll() && (
                            <button
                                type="button"
                                className="salary-component-add-btn"
                                onClick={() => openComponentModal()}
                            >
                                <Plus size={17} />
                                Add component
                            </button>
                        )}
                    </div>

                    <div className="salary-components-toolbar">
                        <div className="salary-components-search">
                            <Search size={17} />
                            <input
                                type="search"
                                value={componentSearch}
                                onChange={(event) =>
                                    setComponentSearch(event.target.value)
                                }
                                placeholder="Search components by name"
                                aria-label="Search salary components"
                            />
                        </div>

                        <select
                            value={componentTypeFilter}
                            onChange={(event) =>
                                setComponentTypeFilter(event.target.value)
                            }
                            aria-label="Filter salary components by type"
                        >
                            <option value="all">All types</option>
                            <option value="earning">Earnings</option>
                            <option value="employee_deduction">
                                Employee deductions
                            </option>
                            <option value="employer_contribution">
                                Employer contributions
                            </option>
                        </select>
                    </div>

                    {componentsError && (
                        <div style={{
                            padding: "0.75rem 1rem",
                            margin: "0 1rem 1rem",
                            borderRadius: "6px",
                            background: "rgba(239, 68, 68, 0.08)",
                            color: "#ef4444",
                            fontSize: "0.875rem",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between"
                        }}>
                            <span>{componentsError}</span>
                            <button
                                type="button"
                                onClick={loadComponents}
                                style={{
                                    background: "transparent",
                                    border: "none",
                                    color: "#ef4444",
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "4px"
                                }}
                            >
                                <RefreshCw size={14} /> Retry
                            </button>
                        </div>
                    )}

                    <div className="salary-components-table-wrap">
                        <table className="salary-components-table">
                            <thead>
                                <tr>
                                    <th>Component</th>
                                    <th>Category</th>
                                    <th>Calculation method</th>
                                    <th>Status</th>
                                    <th className="salary-components-actions-heading">
                                        Actions
                                    </th>
                                </tr>
                            </thead>

                            <tbody>
                                {componentsLoading ? (
                                    <tr>
                                        <td colSpan={5} style={{ textAlign: "center", padding: "2rem" }}>
                                            <p style={{ color: "var(--text-muted, #64748b)" }}>Loading components from server...</p>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredComponents.map((component) => (
                                        <tr key={component.id || component.code}>
                                            <td>
                                                <div className="salary-component-name">
                                                    <strong>{component.name}</strong>
                                                </div>
                                            </td>

                                            <td>
                                                <span
                                                    className={`salary-component-type salary-component-type--${component.type}`}
                                                >
                                                    {componentTypeLabel(component.type)}
                                                </span>
                                            </td>

                                            <td>
                                                <div className="salary-component-calculation">
                                                    <strong>
                                                        {component.calculationMethod === "percentage"
                                                            ? "Percentage"
                                                            : component.calculationMethod === "slab"
                                                                ? "Slab"
                                                                : component.calculationMethod === "per_day"
                                                                    ? "Per Day"
                                                                    : component.calculationMethod === "manual"
                                                                        ? "Manual"
                                                                        : "Fixed Amount"}
                                                    </strong>

                                                    {component.calculationMethod === "percentage" && (
                                                        <span>
                                                            of{" "}
                                                            {component.calculationBasis === "GROSS"
                                                                ? "Gross Salary"
                                                                : component.calculationBasis === "BASIC"
                                                                    ? "Basic Salary"
                                                                    : component.calculationBasis}
                                                        </span>
                                                    )}
                                                    {component.isAdvanced && component.calculationMethod !== "percentage" && (
                                                        <span>{formatAdvancedSummary(component)}</span>
                                                    )}
                                                    {component.isBalancing && (
                                                        <span>Balancing component</span>
                                                    )}
                                                </div>
                                            </td>

                                            <td>
                                                <span
                                                    className={`salary-component-status ${component.active ? "is-active" : "is-inactive"
                                                        }`}
                                                >
                                                    <span className="badge-dot" />
                                                    {component.active ? "Active" : "Inactive"}
                                                </span>
                                            </td>

                                            <td>
                                                <div className="salary-component-row-actions">
                                                    {canUpdatePayroll() && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() => openComponentModal(component)}
                                                                aria-label={`Edit ${component.name}`}
                                                                title="Edit component"
                                                            >
                                                                <Pencil size={16} />
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    toggleComponentStatus(component.id)
                                                                }
                                                                aria-label={`${component.active ? "Deactivate" : "Activate"
                                                                    } ${component.name}`}
                                                                title={
                                                                    component.active
                                                                        ? "Deactivate component"
                                                                        : "Activate component"
                                                                }
                                                            >
                                                                <Power size={16} />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}

                                {!componentsLoading && filteredComponents.length === 0 && (
                                    <tr>
                                        <td colSpan={5}>
                                            <div className="salary-components-empty">
                                                <Wallet size={25} />
                                                <strong>No components found</strong>
                                                <span>
                                                    Try another search or add a salary component.
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                <div className="payroll-settings-bottom-actions">
                    <span className="payroll-settings-hint">
                        {canUpdatePayroll()
                            ? "Remember to save your changes before leaving this page."
                            : "View-only payroll settings access."}
                    </span>

                    {canUpdatePayroll() && (
                        <Button
                            type="submit"
                            form="payroll-settings-form"
                            variant="primary"
                            loading={settingsSaving}
                            disabled={settingsLoading || settingsSaving}
                            className="payroll-settings-save-btn"
                        >
                            <Save size={16} strokeWidth={2} />
                            <span>{settingsSaving ? "Saving..." : "Save settings"}</span>
                        </Button>
                    )}
                </div>
            </form>

            {componentModalOpen && (
                <div
                    className="salary-component-modal-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeComponentModal();
                        }
                    }}
                >
                    <div
                        className="salary-component-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="salary-component-modal-title"
                    >
                        <div className="salary-component-modal-header">
                            <div>
                                <h2 id="salary-component-modal-title">
                                    {editingComponentId
                                        ? "Edit salary component"
                                        : "Add salary component"}
                                </h2>
                                <p>
                                    Define a reusable component. Percentages and fixed amounts are set inside each Salary Structure.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeComponentModal}
                                aria-label="Close component form"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={saveComponent}>
                            <div className="salary-component-form-grid">
                                <div className="payroll-settings-field">
                                    <label htmlFor="componentName">
                                        Component name *
                                    </label>
                                    <input
                                        id="componentName"
                                        value={componentForm.name}
                                        onChange={(event) =>
                                            updateComponentField("name", event.target.value)
                                        }
                                        placeholder="e.g. Basic, HRA, Software Allowance"
                                        maxLength={100}
                                        required
                                    />
                                </div>

                                <div className="payroll-settings-field">
                                    <label htmlFor="componentType">Category *</label>
                                    <select
                                        id="componentType"
                                        value={componentForm.type}
                                        onChange={(event) =>
                                            updateComponentField("type", event.target.value)
                                        }
                                    >
                                        <option value="earning">Earning</option>
                                        <option value="employee_deduction">
                                            Employee Deduction
                                        </option>
                                        <option value="employer_contribution">
                                            Employer Contribution
                                        </option>
                                    </select>
                                </div>

                                <div className="payroll-settings-field">
                                    <label htmlFor="calculationMethod">
                                        Calculation method *
                                    </label>

                                    <select
                                        id="calculationMethod"
                                        value={componentForm.calculationMethod}
                                        disabled={Boolean(componentForm.isAdvanced)}
                                        onChange={(event) => {
                                            const method = event.target.value;
                                            updateComponentField("calculationMethod", method);
                                            if (method === "percentage" && !componentForm.calculationBasis) {
                                                updateComponentField("calculationBasis", "GROSS");
                                            }
                                        }}
                                    >
                                        <option value="fixed">Fixed Amount</option>
                                        <option value="percentage">Percentage</option>
                                        {componentForm.calculationMethod === "slab" && <option value="slab">Slab (Advanced)</option>}
                                        {componentForm.calculationMethod === "per_day" && <option value="per_day">Per Day (Advanced)</option>}
                                        {componentForm.calculationMethod === "manual" && <option value="manual">Manual (Advanced)</option>}
                                    </select>
                                </div>

                                {componentForm.calculationMethod === "percentage" && (
                                    <div className="payroll-settings-field">
                                        <label htmlFor="calculationBasis">
                                            Percentage basis *
                                        </label>
                                        <select
                                            id="calculationBasis"
                                            value={componentForm.calculationBasis || "GROSS"}
                                            disabled={Boolean(componentForm.isAdvanced)}
                                            onChange={(event) => updateComponentField("calculationBasis", event.target.value)}
                                        >
                                            <option value="GROSS">Gross Salary</option>
                                            <option value="BASIC">Basic Salary</option>
                                            {!["GROSS", "BASIC"].includes(componentForm.calculationBasis) && (
                                                <option value={componentForm.calculationBasis}>{componentForm.calculationBasis}</option>
                                            )}
                                        </select>
                                        <small>Percentage values are configured per Salary Structure.</small>
                                    </div>
                                )}
                            </div>

                            {componentForm.isAdvanced && (
                                <div
                                    className="salary-component-advanced-notice"
                                    role="status"
                                    style={{
                                        marginTop: "0.75rem",
                                        padding: "0.65rem 0.85rem",
                                        borderRadius: "8px",
                                        background: "#fef3c7",
                                        color: "#92400e",
                                        fontSize: "0.85rem",
                                        lineHeight: 1.4,
                                    }}
                                >
                                    <strong>Advanced backend rule preserved:</strong>{" "}
                                    {formatAdvancedSummary(componentForm)}. Method and custom formula configuration cannot be overwritten from this quick editor.
                                </div>
                            )}

                            <div className="salary-component-checkboxes">
                                {componentForm.type === "earning" && (
                                    <>
                                        <label>
                                            <input
                                                type="checkbox"
                                                checked={Boolean(componentForm.includeInGross)}
                                                onChange={(event) =>
                                                    updateComponentField("includeInGross", event.target.checked)
                                                }
                                            />
                                            Include in Gross Salary
                                        </label>
                                        <label>
                                            <input
                                                type="checkbox"
                                                checked={Boolean(componentForm.isBalancing)}
                                                onChange={(event) =>
                                                    updateComponentField("isBalancing", event.target.checked)
                                                }
                                            />
                                            Balancing component
                                        </label>
                                    </>
                                )}
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={Boolean(componentForm.includeInCtc)}
                                        onChange={(event) =>
                                            updateComponentField("includeInCtc", event.target.checked)
                                        }
                                    />
                                    Include in Total CTC
                                </label>
                                <label>
                                    <input
                                        type="checkbox"
                                        checked={componentForm.active}
                                        onChange={(event) =>
                                            updateComponentField(
                                                "active",
                                                event.target.checked
                                            )
                                        }
                                    />
                                    Active component
                                </label>
                            </div>

                            {componentError && (
                                <div className="salary-component-form-error" role="alert">
                                    {componentError}
                                </div>
                            )}

                            <div className="salary-component-modal-footer">
                                <button
                                    type="button"
                                    className="salary-component-cancel-btn"
                                    onClick={closeComponentModal}
                                    disabled={componentSaving}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="salary-component-save-btn"
                                    disabled={componentSaving}
                                >
                                    {componentSaving
                                        ? "Saving..."
                                        : editingComponentId
                                            ? "Save changes"
                                            : "Add component"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
