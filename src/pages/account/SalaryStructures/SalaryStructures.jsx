import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  Users,
  Wallet,
  BadgeCheck,
  Pencil,
  X,
  IndianRupee,
  RefreshCw,
  Layers,
  Trash2,
  Download,
  AlertCircle,
  CheckCircle2,
  UserPlus,
} from "lucide-react";

import Button from "../../../components/common/Button/Button";
import Card from "../../../components/common/Card/Card";
import PageHeader from "../../../components/common/PageHeader/PageHeader";
import Drawer from "../../../components/common/Drawer/Drawer";
import FormField from "../../../components/common/FormField/FormField";
import Select from "../../../components/common/Select/Select";
import DatePicker from "../../../components/common/DatePicker/DatePicker";
import PayrollWorkflowNav from "../../../components/account/PayrollWorkflowNav";
import ConfirmModal from "../../../components/common/ConfirmModal/ConfirmModal";
import employeeService from "../../../services/employeeService";
import { useNotification } from "../../../context/NotificationContext";
import {
  canCreatePayroll,
  canUpdatePayroll,
  canDeletePayroll,
  canExportPayroll,
} from "../../../utils/permissionUtils";
import {
  buildStructureRowFromComponent,
  calculateSalaryBreakdown,
  formatRowFormula,
  isBasicComponent,
  normalizeCalculationMethod,
  normalizeCategory,
  normalizePercentageBasis,
  round2,
  validateStructureRows,
} from "../../../utils/salaryCalculation";
import {
  getSalaryStructures,
  getSalaryComponents,
  createSalaryStructure,
  patchSalaryStructure,
  deleteSalaryStructure,
  exportSalaryStructures,
  overrideStructureComponent,
  restoreStructureComponent,
  previewSalaryStructure,
  getSalaryTemplates,
  createSalaryTemplate,
  patchSalaryTemplate,
  deleteSalaryTemplate,
  triggerBlobDownload,
} from "../../../services/api/accountAPI";
import "./SalaryStructures.css";

const extractDrfError = (error, fallback) => {
  const data = error?.response?.data;
  if (!data) return fallback;
  if (typeof data === "string") return data;
  if (data.detail) return Array.isArray(data.detail) ? data.detail.join(" ") : String(data.detail);
  if (data.message) return String(data.message);
  if (data.error) return String(data.error);
  if (typeof data === "object") {
    const msgs = Object.entries(data)
      .map(([field, val]) => {
        const text = Array.isArray(val) ? val.join(" ") : typeof val === "object" ? JSON.stringify(val) : String(val);
        return field === "non_field_errors" ? text : `${field}: ${text}`;
      })
      .filter(Boolean);
    if (msgs.length > 0) return msgs.join("; ");
  }
  return fallback;
};

const unwrapList = (response) => {
  const data = response?.data ?? response;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.results)) return data.data.results;
  return [];
};

const getCurrencySymbol = (currency) => {
  switch (currency) {
    case "USD":
      return "$";
    case "EUR":
      return "€";
    case "GBP":
      return "£";
    case "AED":
      return "د.إ";
    case "INR":
    default:
      return "₹";
  }
};

const formatCurrency = (amount, currency = "INR") => {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
    return "—";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount));
};

const getLocalDate = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatDate = (dateString) => {
  if (!dateString) return "—";
  const [year, month, day] = dateString.split("-");
  if (!year || !month || !day) return dateString;
  return `${day}/${month}/${year}`;
};

const getEmployeeName = (employee) =>
  [employee?.first_name, employee?.middle_name, employee?.last_name]
    .filter(Boolean)
    .join(" ") ||
  employee?.full_name ||
  employee?.name ||
  "Employee";

const getEmployeeDepartment = (employee) => {
  if (typeof employee?.department === "string") return employee.department;
  return (
    employee?.department?.name ||
    employee?.department_name ||
    employee?.department?.department_name ||
    "—"
  );
};

const getEmployeeCode = (employee) =>
  employee?.employee_code ||
  employee?.employee_id ||
  employee?.code ||
  `EMP-${employee?.id ?? "—"}`;

const getActiveComponents = (components = []) =>
  components.filter((component) => component.is_active !== false);

const getComponentId = (component) =>
  String(component.id ?? component.component_id ?? "");

const getComponentName = (component) =>
  component.component_name ?? component.name ?? component.code ?? "Component";

const getStructureStatus = (structure) => {
  const backendStatus = String(structure?.status || "").toUpperCase();
  if (backendStatus === "INACTIVE") return "Inactive";
  if (backendStatus === "SUPERSEDED") return "Superseded";
  if (structure?.effectiveDate && structure.effectiveDate > getLocalDate()) {
    return "Upcoming";
  }
  return "Active";
};

const CATEGORY_LABELS = {
  EARNING: "Earning",
  DEDUCTION: "Employee Deduction",
  EMPLOYER_CONTRIBUTION: "Employer Contribution",
};

const CATEGORY_ORDER = {
  EARNING: 0,
  DEDUCTION: 1,
  EMPLOYER_CONTRIBUTION: 2,
};

const sortRowsByCategory = (rows) =>
  [...rows].sort(
    (a, b) =>
      (CATEGORY_ORDER[normalizeCategory(a.category)] ?? 9) -
      (CATEGORY_ORDER[normalizeCategory(b.category)] ?? 9)
  );

const mapItemsToRows = (items = [], componentList = [], valueKey = "value") => {
  const byId = new Map(
    componentList.map((comp) => [getComponentId(comp), comp])
  );
  return sortRowsByCategory(
    (Array.isArray(items) ? items : [])
      .map((item) => {
        const compId = String(item.component_id ?? item.component?.id ?? item.id ?? "");
        const comp = byId.get(compId) || item;
        return buildStructureRowFromComponent(comp, item, valueKey);
      })
      .filter((row) => row.componentId)
  );
};

const normalizeStructure = (item, componentList = []) => {
  const rows = mapItemsToRows(item.items, componentList, "value");
  const summary = item.calculation_summary || item.calculationSummary || null;
  const salaryMode = String(item.salary_mode || item.salaryMode || "GROSS").toUpperCase();
  const salaryFrequency = String(
    item.salary_frequency || item.salaryFrequency || "MONTHLY"
  ).toUpperCase();
  const targetSalary =
    item.target_salary ??
    item.targetSalary ??
    (salaryMode === "CTC"
      ? summary?.entered_target_salary ?? summary?.ctc
      : summary?.entered_target_salary ?? summary?.gross_salary) ??
    "";

  const balId =
    item.balancing_component ??
    item.balancingComponent ??
    rows.find((r) => r.isBalancing)?.componentId ??
    null;

  return {
    ...item,
    id: item.id,
    employeeId: String(
      item.employee_id ??
        item.employee?.id ??
        item.employeeId ??
        (typeof item.employee === "object" ? item.employee?.id : item.employee) ??
        ""
    ),
    effectiveDate:
      item.effective_from ?? item.effectiveDate ?? item.effective_date ?? "",
    effectiveTo:
      item.effective_to ?? item.effectiveTo ?? item.effective_date_to ?? "",
    status: String(item.status || "ACTIVE").toUpperCase(),
    currency: item.currency || "INR",
    paymentMethod: item.payment_method || item.paymentMethod || "BANK_TRANSFER",
    bankName: item.bank_name || item.bankName || "",
    accountNumber: item.account_number || item.accountNumber || "",
    ifscCode: item.ifsc_code || item.ifscCode || "",
    panNumber: item.pan_number || item.panNumber || "",
    uanNumber: item.uan_number || item.uanNumber || "",
    templateId:
      item.template_id ??
      item.template?.id ??
      item.templateId ??
      (typeof item.template === "number" ? item.template : null),
    templateName:
      item.template_name ?? item.template?.name ?? item.templateName ?? "",
    balancingComponentId: balId ? String(balId) : "",
    salaryMode,
    salaryFrequency,
    targetSalary: targetSalary !== null && targetSalary !== undefined ? String(targetSalary) : "",
    calculationSummary: summary,
    rows,
  };
};

const normalizeTemplate = (item, componentList = []) => {
  const rows = mapItemsToRows(item.components, componentList, "default_value");
  const balId =
    item.balancing_component ??
    item.balancingComponent ??
    rows.find((r) => r.isBalancing)?.componentId ??
    null;
  return {
    ...item,
    id: item.id,
    name: item.name ?? "",
    description: item.description ?? "",
    balancingComponentId: balId ? String(balId) : "",
    rows,
  };
};

const getAssignmentSummaryNumbers = (structure) => {
  const summary = structure?.calculationSummary;
  if (
    summary &&
    typeof summary === "object" &&
    summary.gross_salary !== undefined &&
    summary.gross_salary !== null
  ) {
    const gross = Number(summary.gross_salary);
    const deductions = Number(summary.total_deductions ?? 0);
    const net =
      summary.net_salary !== undefined && summary.net_salary !== null
        ? Number(summary.net_salary)
        : round2(gross - deductions);
    const employerContributions = Number(summary.total_employer_contributions ?? 0);
    const ctc =
      summary.ctc !== undefined && summary.ctc !== null
        ? Number(summary.ctc)
        : round2(gross + employerContributions);
    return { valid: true, gross, deductions, net, employerContributions, ctc };
  }

  if (Array.isArray(structure?.rows) && structure.rows.length > 0) {
    const calc = calculateSalaryBreakdown({
      salaryMode: structure.salaryMode,
      salaryFrequency: structure.salaryFrequency,
      targetSalary: structure.targetSalary,
      rows: structure.rows,
      requireTargetSalary: false,
    });
    if (calc.valid) {
      return {
        valid: true,
        gross: calc.grossMonthly,
        deductions: calc.deductionsMonthly,
        net: calc.netMonthly,
        employerContributions: calc.employerContributionsMonthly,
        ctc: calc.ctcMonthly,
      };
    }
  }

  const rawGross = structure?.gross ?? structure?.gross_salary;
  const rawNet = structure?.net ?? structure?.net_salary;
  if (
    rawGross !== undefined &&
    rawGross !== null &&
    Number.isFinite(Number(rawGross))
  ) {
    const gross = Number(rawGross);
    const deductions = Number(
      structure?.totalDeductions ?? structure?.total_deductions ?? 0
    );
    const net =
      rawNet !== undefined && rawNet !== null && Number.isFinite(Number(rawNet))
        ? Number(rawNet)
        : round2(gross - deductions);
    const employerContributions = Number(
      structure?.totalEmployerContributions ??
        structure?.total_employer_contributions ??
        0
    );
    const ctc =
      structure?.ctc !== undefined &&
      structure?.ctc !== null &&
      Number.isFinite(Number(structure.ctc))
        ? Number(structure.ctc)
        : round2(gross + employerContributions);
    return { valid: true, gross, deductions, net, employerContributions, ctc };
  }

  return {
    valid: false,
    gross: null,
    deductions: null,
    net: null,
    employerContributions: null,
    ctc: null,
  };
};

const EMPTY_ASSIGNMENT_FORM = {
  employeeId: "",
  templateId: "",
  balancingComponentId: "",
  effectiveDate: "",
  effectiveTo: "",
  status: "ACTIVE",
  salaryMode: "GROSS",
  salaryFrequency: "MONTHLY",
  targetSalary: "",
  currency: "INR",
  paymentMethod: "BANK_TRANSFER",
  bankName: "",
  accountNumber: "",
  ifscCode: "",
  panNumber: "",
  uanNumber: "",
  rows: [],
};

const EMPTY_TEMPLATE_FORM = {
  name: "",
  description: "",
  balancingComponentId: "",
  rows: [],
  sampleSalary: "40000",
};

const STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "SUPERSEDED", label: "Superseded" },
];

const CURRENCY_OPTIONS = [
  { value: "INR", label: "INR (₹) - Indian Rupee" },
  { value: "USD", label: "USD ($) - US Dollar" },
  { value: "EUR", label: "EUR (€) - Euro" },
  { value: "GBP", label: "GBP (£) - British Pound" },
  { value: "AED", label: "AED (د.إ) - UAE Dirham" },
];

const PAYMENT_METHOD_OPTIONS = [
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "CASH", label: "Cash" },
  { value: "CHEQUE", label: "Cheque" },
];

function ComponentRowsEditor({
  rows,
  availableComponents,
  currency = "INR",
  onAddComponent,
  onUpdateRow,
  onRemoveRow,
  readOnly = false,
}) {
  const [selectedToAdd, setSelectedToAdd] = useState("");
  const currencySymbol = getCurrencySymbol(currency);

  const usedIds = useMemo(
    () => new Set(rows.map((r) => String(r.componentId))),
    [rows]
  );

  const unusedComponents = useMemo(
    () =>
      availableComponents.filter(
        (comp) => !usedIds.has(getComponentId(comp))
      ),
    [availableComponents, usedIds]
  );

  const handleAdd = (compId) => {
    if (!compId) return;
    const component = availableComponents.find(
      (c) => getComponentId(c) === String(compId)
    );
    if (!component) return;
    onAddComponent(component);
    setSelectedToAdd("");
  };

  return (
    <div className="salary-rows-editor">
      {!readOnly && (
        <div className="salary-rows-editor__add">
          <Select
            value={selectedToAdd}
            onChange={(val) => {
              setSelectedToAdd(val);
              handleAdd(val);
            }}
            options={unusedComponents.map((comp) => ({
              value: getComponentId(comp),
              label: `${getComponentName(comp)} (${
                CATEGORY_LABELS[normalizeCategory(comp.component_type)] || "Earning"
              })`,
            }))}
            placeholder={
              unusedComponents.length === 0
                ? "All active components added"
                : "Select a component to add..."
            }
            disabled={unusedComponents.length === 0}
          />
        </div>
      )}

      {rows.length === 0 ? (
        <div className="salary-rows-editor__empty">
          No salary components added yet. Select components above to build this structure.
        </div>
      ) : (
        <div className="salary-rows-editor__list">
          {rows.map((row) => {
            const method = normalizeCalculationMethod(row.calculationMethod);
            const categoryLabel =
              CATEGORY_LABELS[normalizeCategory(row.category)] || "Earning";

            return (
              <div className="salary-row-card" key={row.componentId}>
                <div className="salary-row-card__header">
                  <div>
                    <strong>{row.name}</strong>
                    <span
                      className={`salary-row-category salary-row-category--${normalizeCategory(
                        row.category
                      ).toLowerCase()}`}
                    >
                      {categoryLabel}
                    </span>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      className="salary-row-remove-btn"
                      onClick={() => onRemoveRow(row.componentId)}
                      aria-label={`Remove ${row.name}`}
                      title="Remove component"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                <div className="salary-row-card__controls">
                  {row.hasCustomFormula ? (
                    <>
                      <div className="salary-row-field">
                        <label>Calculation (Preserved)</label>
                        <input
                          type="text"
                          disabled
                          value={formatRowFormula(row, currencySymbol)}
                          title="Advanced backend formula preserved intact"
                        />
                      </div>
                      {row.rawCalculationMethod !== "SLAB" && (
                        <div className="salary-row-field">
                          <label>
                            {method === "PERCENTAGE"
                              ? "Percentage (%)"
                              : row.rawCalculationMethod === "PER_DAY"
                                ? `Monthly Base (${currencySymbol})`
                                : `Amount (${currencySymbol})`}
                          </label>
                          <div className="salary-input-with-prefix">
                            <span>{method === "PERCENTAGE" ? "%" : currencySymbol}</span>
                            <input
                              type="number"
                              min="0"
                              max={method === "PERCENTAGE" ? "100" : undefined}
                              step="0.01"
                              disabled={readOnly}
                              value={row.value}
                              onChange={(e) =>
                                onUpdateRow(row.componentId, { value: e.target.value })
                              }
                              placeholder="0"
                            />
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="salary-row-field">
                        <label>Calculation</label>
                        <select
                          value={method}
                          disabled={readOnly}
                          onChange={(e) =>
                            onUpdateRow(row.componentId, {
                              calculationMethod: e.target.value,
                              rawCalculationMethod: e.target.value,
                              percentageBasis:
                                e.target.value === "PERCENTAGE"
                                  ? isBasicComponent(row)
                                    ? "GROSS"
                                    : normalizePercentageBasis(row.percentageBasis || "GROSS")
                                  : row.percentageBasis,
                            })
                          }
                        >
                          <option value="FIXED">Fixed Amount</option>
                          <option value="PERCENTAGE">Percentage</option>
                        </select>
                      </div>

                      {method === "PERCENTAGE" && (
                        <div className="salary-row-field">
                          <label>Percentage of</label>
                          <select
                            value={normalizePercentageBasis(row.percentageBasis)}
                            disabled={readOnly}
                            onChange={(e) =>
                              onUpdateRow(row.componentId, {
                                percentageBasis: e.target.value,
                              })
                            }
                          >
                            <option value="GROSS">Gross Salary</option>
                            <option value="BASIC">Basic Salary</option>
                          </select>
                        </div>
                      )}

                      <div className="salary-row-field">
                        <label>
                          {method === "PERCENTAGE"
                            ? "Percentage (%)"
                            : `Monthly Amount (${currencySymbol})`}
                        </label>
                        <div className="salary-input-with-prefix">
                          <span>{method === "PERCENTAGE" ? "%" : currencySymbol}</span>
                          <input
                            type="number"
                            min="0"
                            max={method === "PERCENTAGE" ? "100" : undefined}
                            step="0.01"
                            disabled={readOnly}
                            value={row.value}
                            onChange={(e) =>
                              onUpdateRow(row.componentId, { value: e.target.value })
                            }
                            placeholder="0"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const SalaryStructures = () => {
  const { showNotification } = useNotification();
  const notify = useCallback(
    (type, message) => showNotification({ type, message }),
    [showNotification]
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab = requestedTab === "structures" ? "structures" : "assignments";

  const setActiveTab = (tab) => {
    setSearchParams({ tab }, { replace: true });
  };

  const [employees, setEmployees] = useState([]);
  const [employeesLoading, setEmployeesLoading] = useState(true);
  const [employeesError, setEmployeesError] = useState(false);

  const [structures, setStructures] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [salaryComponents, setSalaryComponents] = useState([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedStructureIds, setSelectedStructureIds] = useState([]);
  const [deletingStructureId, setDeletingStructureId] = useState(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Employee Salary Assignment Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    ...EMPTY_ASSIGNMENT_FORM,
    effectiveDate: getLocalDate(),
  });
  const [customizeStructureRows, setCustomizeStructureRows] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Saved item manual override controls (preserves existing audit trail)
  const [structOverrideTarget, setStructOverrideTarget] = useState(null);
  const [structOverrideAmt, setStructOverrideAmt] = useState("");
  const [structOverrideReason, setStructOverrideReason] = useState("");
  const [structOverrideSaving, setStructOverrideSaving] = useState(false);

  // Salary Structure (Template) Drawer state
  const [templateDrawerOpen, setTemplateDrawerOpen] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [templateForm, setTemplateForm] = useState({ ...EMPTY_TEMPLATE_FORM });
  const [templateError, setTemplateError] = useState("");
  const [templateSaving, setTemplateSaving] = useState(false);

  const [confirmModal, setConfirmModal] = useState({
    open: false,
    title: "",
    description: "",
    confirmText: "Delete",
    variant: "danger",
    loading: false,
    onConfirm: null,
  });

  const [serverPreview, setServerPreview] = useState(null);

  const loadStructuresAndTemplates = useCallback(async (forceFresh = false) => {
    setDataLoading(true);
    setDataError("");
    try {
      const reqCfg = forceFresh ? { skipCache: true } : {};
      const [structureResponse, templateResponse, componentResponse] =
        await Promise.all([
          getSalaryStructures({}, reqCfg),
          getSalaryTemplates({}, reqCfg),
          getSalaryComponents({}, reqCfg),
        ]);
      const componentList = unwrapList(componentResponse);
      setSalaryComponents(componentList);
      setStructures(
        unwrapList(structureResponse).map((item) =>
          normalizeStructure(item, componentList)
        )
      );
      setTemplates(
        unwrapList(templateResponse)
          .filter((item) => item.is_active !== false)
          .map((item) => normalizeTemplate(item, componentList))
      );
    } catch (error) {
      console.error("Failed to load salary data:", error);
      setStructures([]);
      setTemplates([]);
      setDataError("Unable to load salary structures and assignments.");
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadStructuresAndTemplates);
  }, [loadStructuresAndTemplates]);

  useEffect(() => {
    let mounted = true;
    const loadEmployees = async () => {
      setEmployeesLoading(true);
      try {
        const response = await employeeService.getAll();
        const employeeList = Array.isArray(response)
          ? response
          : Array.isArray(response?.results)
            ? response.results
            : Array.isArray(response?.data)
              ? response.data
              : [];
        if (mounted) {
          setEmployees(employeeList);
          setEmployeesError(false);
        }
      } catch (error) {
        console.error("Failed to load employees:", error);
        if (mounted) {
          setEmployees([]);
          setEmployeesError(true);
          notify("error", "Unable to load employees. Please try again.");
        }
      } finally {
        if (mounted) setEmployeesLoading(false);
      }
    };
    loadEmployees();
    return () => {
      mounted = false;
    };
  }, [notify]);

  const activeComponents = useMemo(
    () => getActiveComponents(salaryComponents),
    [salaryComponents]
  );

  const employeeMap = useMemo(
    () => new Map(employees.map((employee) => [String(employee.id), employee])),
    [employees]
  );

  const employeeOptions = useMemo(
    () =>
      employees
        .filter(
          (employee) =>
            employee?.id !== undefined &&
            employee?.id !== null &&
            String(employee?.employment_status || "").toLowerCase() !== "inactive" &&
            String(employee?.employment_status || "").toLowerCase() !== "terminated" &&
            employee?.is_active !== false
        )
        .map((employee) => ({
          value: String(employee.id),
          label: `${getEmployeeName(employee)} (${getEmployeeCode(employee)})`,
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [employees]
  );

  const templateOptions = useMemo(
    () =>
      templates.map((tpl) => ({
        value: String(tpl.id),
        label: tpl.name,
      })),
    [templates]
  );

  const visibleStructures = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return [...structures]
      .filter((structure) => {
        const employee = employeeMap.get(String(structure.employeeId));
        const name = getEmployeeName(employee).toLowerCase();
        const code = getEmployeeCode(employee).toLowerCase();
        const department = getEmployeeDepartment(employee).toLowerCase();
        const templateName = String(structure.templateName || "").toLowerCase();

        const matchesSearch =
          !normalizedSearch ||
          name.includes(normalizedSearch) ||
          code.includes(normalizedSearch) ||
          department.includes(normalizedSearch) ||
          templateName.includes(normalizedSearch);

        const matchesStatus =
          statusFilter === "ALL" ||
          getStructureStatus(structure).toUpperCase() === statusFilter;

        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        const dateComparison = String(b.effectiveDate || "").localeCompare(
          String(a.effectiveDate || "")
        );
        if (dateComparison !== 0) return dateComparison;
        return getEmployeeName(
          employeeMap.get(String(a.employeeId))
        ).localeCompare(
          getEmployeeName(employeeMap.get(String(b.employeeId)))
        );
      });
  }, [structures, employeeMap, search, statusFilter]);

  const summary = useMemo(() => {
    const activeEmployeeIds = new Set();
    let activeCount = 0;
    let totalMonthlyGross = 0;
    let totalMonthlyCtc = 0;

    structures.forEach((structure) => {
      const status = getStructureStatus(structure);
      if (status === "Active") {
        activeCount += 1;
        activeEmployeeIds.add(String(structure.employeeId));
        const nums = getAssignmentSummaryNumbers(structure);
        if (nums.valid) {
          totalMonthlyGross += nums.gross || 0;
          totalMonthlyCtc += nums.ctc || 0;
        }
      }
    });

    return {
      total: structures.length,
      employeesCovered: activeEmployeeIds.size,
      active: activeCount,
      totalMonthlyGross: round2(totalMonthlyGross),
      totalMonthlyCtc: round2(totalMonthlyCtc),
    };
  }, [structures]);

  // Live synchronous calculation for Employee Salary Assignment Drawer
  const clientBreakdown = useMemo(
    () =>
      calculateSalaryBreakdown({
        salaryMode: form.salaryMode,
        salaryFrequency: form.salaryFrequency,
        targetSalary: form.targetSalary,
        rows: form.rows,
        requireTargetSalary: true,
        balancingComponentId: form.balancingComponentId || null,
      }),
    [form.salaryMode, form.salaryFrequency, form.targetSalary, form.rows, form.balancingComponentId]
  );

  // Sync advanced / balancing formulas cleanly with backend /salary-structures/preview/
  useEffect(() => {
    const needsBackendPreview =
      drawerOpen &&
      form.rows.length > 0 &&
      Number(form.targetSalary) > 0 &&
      (clientBreakdown.hasBackendOnlyFormula || Boolean(form.balancingComponentId));

    if (!needsBackendPreview) {
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await previewSalaryStructure({
          salary_mode: form.salaryMode || "GROSS",
          salary_frequency: form.salaryFrequency || "MONTHLY",
          target_salary: String(Number(form.targetSalary)),
          balancing_component: form.balancingComponentId ? Number(form.balancingComponentId) : null,
          items: form.rows.map((row) => ({
            component_id: Number(row.componentId),
            value: String(Number(row.value) || 0),
            calculation_config_override: row.hasCustomFormula
              ? row.rawConfigOverride || {}
              : {
                  calculation_method: normalizeCalculationMethod(row.calculationMethod),
                  ...(normalizeCalculationMethod(row.calculationMethod) === "PERCENTAGE"
                    ? { base_components: [normalizePercentageBasis(row.percentageBasis)] }
                    : {}),
                },
            ...(row.isOverridden
              ? {
                  is_overridden: true,
                  overridden_amount: row.overriddenAmount,
                  override_reason: row.overrideReason || "",
                }
              : {}),
          })),
        });
        if (!cancelled && res) {
          setServerPreview({ valid: true, data: res });
        }
      } catch (err) {
        if (!cancelled) {
          setServerPreview({
            valid: false,
            error: extractDrfError(err, "Unable to reconcile advanced salary structure."),
          });
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    drawerOpen,
    form.salaryMode,
    form.salaryFrequency,
    form.targetSalary,
    form.rows,
    form.balancingComponentId,
    clientBreakdown.hasBackendOnlyFormula,
  ]);

  const liveBreakdown = useMemo(() => {
    if (
      clientBreakdown.hasBackendOnlyFormula &&
      serverPreview &&
      Number(form.targetSalary) > 0
    ) {
      if (!serverPreview.valid) {
        return {
          ...clientBreakdown,
          valid: false,
          error: serverPreview.error || clientBreakdown.error,
        };
      }
      const p = serverPreview.data;
      const toUiRows = (items = []) =>
        items.map((it) => {
          const matchedRow = form.rows.find(
            (r) => String(r.componentId) === String(it.component_id)
          );
          return {
            ...(matchedRow || {}),
            componentId: String(it.component_id ?? ""),
            name: it.name,
            code: it.code,
            calculationMethod: it.calculation_method,
            rawCalculationMethod: it.calculation_method,
            percentageBasis: it.calculation_basis || matchedRow?.percentageBasis || "BASIC",
            rawBasisLabel: it.calculation_basis || matchedRow?.rawBasisLabel || "",
            value: String(it.configured_value ?? matchedRow?.value ?? 0),
            monthlyAmount: Number(it.amount || 0),
            annualAmount: Number(it.annual_amount ?? Number(it.amount || 0) * 12),
            isOverridden: Boolean(it.is_overridden),
            isBalancing: Boolean(it.is_balancing),
          };
        });
      return {
        valid: true,
        error: "",
        hasBackendOnlyFormula: true,
        mode: p.salary_mode || clientBreakdown.mode,
        frequency: p.salary_frequency || clientBreakdown.frequency,
        monthlyTargetSalary: Number(p.monthly_target_salary ?? clientBreakdown.monthlyTargetSalary ?? 0),
        annualTargetSalary: Number(p.annual_target_salary ?? clientBreakdown.annualTargetSalary ?? 0),
        basicMonthly: Number(p.basic_salary ?? 0),
        grossMonthly: Number(p.gross_salary ?? 0),
        deductionsMonthly: Number(p.total_deductions ?? 0),
        netMonthly: Number(p.net_salary ?? 0),
        employerContributionsMonthly: Number(p.total_employer_contributions ?? 0),
        ctcMonthly: Number(p.ctc ?? 0),
        grossAnnual: Number(p.annual?.gross_salary ?? Number(p.gross_salary || 0) * 12),
        deductionsAnnual: Number(p.annual?.total_deductions ?? Number(p.total_deductions || 0) * 12),
        netAnnual: Number(p.annual?.net_salary ?? Number(p.net_salary || 0) * 12),
        employerContributionsAnnual: Number(
          p.annual?.total_employer_contributions ?? Number(p.total_employer_contributions || 0) * 12
        ),
        ctcAnnual: Number(p.annual?.ctc ?? Number(p.ctc || 0) * 12),
        earnings: toUiRows(p.earnings_breakdown),
        deductions: toUiRows(p.deductions_breakdown),
        employerContributions: toUiRows(p.employer_contributions_breakdown),
      };
    }
    return clientBreakdown;
  }, [clientBreakdown, serverPreview, form.rows, form.targetSalary]);

  // Live preview calculation for Salary Structure (Template) Drawer
  const templateSampleBreakdown = useMemo(
    () =>
      calculateSalaryBreakdown({
        salaryMode: "GROSS",
        salaryFrequency: "MONTHLY",
        targetSalary: templateForm.sampleSalary,
        rows: templateForm.rows,
        requireTargetSalary: true,
        balancingComponentId: templateForm.balancingComponentId || null,
      }),
    [templateForm.sampleSalary, templateForm.rows, templateForm.balancingComponentId]
  );

  const templateRowError = useMemo(
    () => (templateForm.rows.length > 0 ? validateStructureRows(templateForm.rows) : ""),
    [templateForm.rows]
  );

  // Assignment form helpers
  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field] && !current.form) return current;
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  };

  const handleEmployeeChange = (employeeId) => {
    updateField("employeeId", employeeId);
    if (!employeeId) return;
    const employee = employeeMap.get(String(employeeId));
    if (employee) {
      setForm((prev) => ({
        ...prev,
        employeeId,
        bankName: prev.bankName || employee.bank_name || employee.bankName || "",
        accountNumber:
          prev.accountNumber ||
          employee.account_number ||
          employee.accountNumber ||
          "",
        ifscCode: prev.ifscCode || employee.ifsc_code || employee.ifscCode || "",
        panNumber:
          prev.panNumber || employee.pan_number || employee.panNumber || employee.pan || "",
        uanNumber:
          prev.uanNumber || employee.uan_number || employee.uanNumber || employee.uan || "",
      }));
    }
  };

  const handleTemplateSelectInAssignment = (templateId) => {
    setServerPreview(null);
    if (!templateId) {
      setCustomizeStructureRows(true);
      setForm((prev) => ({
        ...prev,
        templateId: "",
      }));
      return;
    }

    const template = templates.find((t) => String(t.id) === String(templateId));
    if (template) {
      setCustomizeStructureRows(false);
      setForm((prev) => ({
        ...prev,
        templateId: String(template.id),
        balancingComponentId: template.balancingComponentId || "",
        rows: template.rows.map((row) => ({ ...row })),
      }));
      setErrors((current) => {
        const next = { ...current };
        delete next.form;
        return next;
      });
    }
  };

  const openCreateDrawer = (defaultTemplateId = "") => {
    setEditingId(null);
    setServerPreview(null);
    const tpl = defaultTemplateId
      ? templates.find((t) => String(t.id) === String(defaultTemplateId))
      : null;

    setForm({
      ...EMPTY_ASSIGNMENT_FORM,
      effectiveDate: getLocalDate(),
      templateId: tpl ? String(tpl.id) : "",
      balancingComponentId: tpl?.balancingComponentId ? String(tpl.balancingComponentId) : "",
      rows: tpl ? tpl.rows.map((r) => ({ ...r })) : [],
    });
    setCustomizeStructureRows(!tpl);
    setStructOverrideTarget(null);
    setErrors({});
    setDrawerOpen(true);
  };

  const openEditDrawer = (structure) => {
    setEditingId(structure.id);
    setServerPreview(null);
    setForm({
      employeeId: String(structure.employeeId),
      templateId: structure.templateId ? String(structure.templateId) : "",
      balancingComponentId: structure.balancingComponentId ? String(structure.balancingComponentId) : "",
      effectiveDate: structure.effectiveDate || "",
      effectiveTo: structure.effectiveTo || "",
      status: structure.status || "ACTIVE",
      salaryMode: structure.salaryMode || "GROSS",
      salaryFrequency: structure.salaryFrequency || "MONTHLY",
      targetSalary: structure.targetSalary ?? "",
      currency: structure.currency || "INR",
      paymentMethod: structure.paymentMethod || "BANK_TRANSFER",
      bankName: structure.bankName || "",
      accountNumber: structure.accountNumber || "",
      ifscCode: structure.ifscCode || "",
      panNumber: structure.panNumber || "",
      uanNumber: structure.uanNumber || "",
      rows: (structure.rows || []).map((r) => ({ ...r })),
    });
    setCustomizeStructureRows(!structure.templateId);
    setStructOverrideTarget(null);
    setErrors({});
    setDrawerOpen(true);
  };

  const addRowToAssignment = (component) => {
    setServerPreview(null);
    const newRow = buildStructureRowFromComponent(component);
    setForm((prev) => ({
      ...prev,
      balancingComponentId:
        prev.balancingComponentId || (newRow.isBalancing ? newRow.componentId : ""),
      rows: sortRowsByCategory([...prev.rows, newRow]),
    }));
  };

  const updateAssignmentRow = (componentId, patch) => {
    setServerPreview(null);
    setForm((prev) => ({
      ...prev,
      rows: prev.rows.map((row) =>
        String(row.componentId) === String(componentId)
          ? { ...row, ...patch }
          : row
      ),
    }));
  };

  const removeAssignmentRow = (componentId) => {
    setServerPreview(null);
    setForm((prev) => ({
      ...prev,
      balancingComponentId:
        String(prev.balancingComponentId) === String(componentId)
          ? ""
          : prev.balancingComponentId,
      rows: prev.rows.filter(
        (row) => String(row.componentId) !== String(componentId)
      ),
    }));
  };

  const validateAssignmentForm = () => {
    const nextErrors = {};

    if (!form.employeeId) {
      nextErrors.employeeId = "Please select an employee.";
    }
    if (!form.effectiveDate) {
      nextErrors.effectiveDate = "Please select an effective start date.";
    }
    if (form.effectiveDate && form.effectiveTo && form.effectiveTo < form.effectiveDate) {
      nextErrors.effectiveTo =
        "Effective To date must be on or after Effective From date.";
    }

    if (form.paymentMethod === "BANK_TRANSFER" && form.accountNumber && form.accountNumber.length < 6) {
      nextErrors.accountNumber = "Account number must be at least 6 characters.";
    }
    if (form.ifscCode && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.ifscCode.trim().toUpperCase())) {
      nextErrors.ifscCode = "Invalid IFSC format (e.g. HDFC0001234).";
    }
    if (form.panNumber && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(form.panNumber.trim().toUpperCase())) {
      nextErrors.panNumber = "Invalid PAN format (e.g. ABCDE1234F).";
    }
    if (form.uanNumber && !/^\d{12}$/.test(form.uanNumber.trim())) {
      nextErrors.uanNumber = "UAN must be exactly 12 digits.";
    }

    const duplicateDate = structures.some(
      (structure) =>
        String(structure.employeeId) === String(form.employeeId) &&
        structure.effectiveDate === form.effectiveDate &&
        structure.id !== editingId
    );
    if (duplicateDate) {
      nextErrors.effectiveDate =
        "A salary assignment already exists for this employee on this date.";
    }

    if (!liveBreakdown.valid) {
      nextErrors.form =
        liveBreakdown.error ||
        "Please fix salary calculation issues before saving.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSaveAssignment = async (event) => {
    event.preventDefault();
    if (saving || !validateAssignmentForm()) return;

    const existingStructure = editingId
      ? structures.find((item) => item.id === editingId)
      : null;
    const existingItems = existingStructure?.items ?? [];

    const payload = {
      employee: Number(form.employeeId),
      template: form.templateId ? Number(form.templateId) : null,
      effective_from: form.effectiveDate,
      effective_to: form.effectiveTo || null,
      status: form.status || "ACTIVE",
      salary_mode: form.salaryMode || "GROSS",
      salary_frequency: form.salaryFrequency || "MONTHLY",
      target_salary: String(Number(form.targetSalary)),
      balancing_component: form.balancingComponentId
        ? Number(form.balancingComponentId)
        : null,
      currency: form.currency || "INR",
      payment_method: form.paymentMethod || "BANK_TRANSFER",
      bank_name: form.bankName?.trim() || "",
      account_number: form.accountNumber?.trim() || "",
      ifsc_code: form.ifscCode?.trim()?.toUpperCase() || "",
      pan_number: form.panNumber?.trim()?.toUpperCase() || "",
      uan_number: form.uanNumber?.trim() || "",
      items: form.rows.map((row) => {
        const existingItem = existingItems.find(
          (item) =>
            String(item.component_id ?? item.component?.id) ===
            String(row.componentId)
        );
        const method = normalizeCalculationMethod(row.calculationMethod);
        const basis = normalizePercentageBasis(row.percentageBasis);
        const configOverride = row.hasCustomFormula
          ? row.rawConfigOverride || {}
          : {
              calculation_method: method,
              ...(method === "PERCENTAGE" ? { base_components: [basis] } : {}),
            };
        return {
          component_id: Number(row.componentId),
          value: String(Number(row.value) || 0),
          calculation_config_override: configOverride,
          ...(existingItem?.is_overridden
            ? {
                is_overridden: true,
                overridden_amount: existingItem.overridden_amount,
                override_reason: existingItem.override_reason || "",
              }
            : {}),
        };
      }),
    };

    setSaving(true);
    try {
      const savedResponse =
        editingId !== null && editingId !== undefined
          ? await patchSalaryStructure(editingId, payload)
          : await createSalaryStructure(payload);
      const savedRaw = savedResponse?.data ?? savedResponse;
      const persistedSummary =
        savedRaw?.calculation_summary ?? savedRaw?.calculationSummary;
      const persistedTarget =
        savedRaw?.target_salary ?? savedRaw?.targetSalary;
      if (
        savedRaw &&
        Number(form.targetSalary) > 0 &&
        (persistedTarget === undefined ||
          persistedTarget === null ||
          persistedSummary?.gross_salary === undefined)
      ) {
        notify(
          "warning",
          "Assignment saved, but the connected backend did not persist target_salary or return calculation_summary. Verify your backend URL and payroll migrations."
        );
      }
      if (savedRaw && savedRaw.id) {
        const normalizedSaved = normalizeStructure(savedRaw, salaryComponents);
        setStructures((prev) =>
          editingId !== null && editingId !== undefined
            ? prev.map((item) =>
                String(item.id) === String(normalizedSaved.id)
                  ? normalizedSaved
                  : item
              )
            : [normalizedSaved, ...prev]
        );
      }
      setDrawerOpen(false);
      setEditingId(null);
      setErrors({});
      notify(
        "success",
        editingId
          ? "Employee salary assignment updated."
          : "Employee salary assigned."
      );
      await loadStructuresAndTemplates(true);
    } catch (error) {
      console.error("Failed to save employee salary assignment:", error);
      const message = extractDrfError(error, "Unable to save the employee salary assignment.");
      setErrors((current) => ({ ...current, form: message }));
      notify("error", message);
    } finally {
      setSaving(false);
    }
  };

  // Structure (Template) Drawer helpers
  const openTemplateDrawer = (template = null) => {
    setEditingTemplateId(template?.id ?? null);
    setTemplateForm(
      template
        ? {
            name: template.name,
            description: template.description || "",
            balancingComponentId: template.balancingComponentId ? String(template.balancingComponentId) : "",
            rows: (template.rows || []).map((r) => ({ ...r })),
            sampleSalary: "40000",
          }
        : { ...EMPTY_TEMPLATE_FORM }
    );
    setTemplateError("");
    setTemplateDrawerOpen(true);
  };

  const addRowToTemplate = (component) => {
    const newRow = buildStructureRowFromComponent(component);
    setTemplateForm((prev) => ({
      ...prev,
      balancingComponentId:
        prev.balancingComponentId || (newRow.isBalancing ? newRow.componentId : ""),
      rows: sortRowsByCategory([...prev.rows, newRow]),
    }));
    setTemplateError("");
  };

  const updateTemplateRow = (componentId, patch) => {
    setTemplateForm((prev) => ({
      ...prev,
      rows: prev.rows.map((row) =>
        String(row.componentId) === String(componentId)
          ? { ...row, ...patch }
          : row
      ),
    }));
    setTemplateError("");
  };

  const removeTemplateRow = (componentId) => {
    setTemplateForm((prev) => ({
      ...prev,
      balancingComponentId:
        String(prev.balancingComponentId) === String(componentId)
          ? ""
          : prev.balancingComponentId,
      rows: prev.rows.filter(
        (row) => String(row.componentId) !== String(componentId)
      ),
    }));
    setTemplateError("");
  };

  const saveTemplate = async (event) => {
    event.preventDefault();
    const trimmedName = templateForm.name.trim();
    if (!trimmedName) {
      setTemplateError("Enter a salary structure name.");
      return;
    }

    const duplicateTemplate = templates.some(
      (tpl) =>
        tpl.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
        tpl.id !== editingTemplateId
    );
    if (duplicateTemplate) {
      setTemplateError("A salary structure with this name already exists.");
      return;
    }

    const rowValidationError = validateStructureRows(templateForm.rows);
    if (rowValidationError) {
      setTemplateError(rowValidationError);
      return;
    }

    const payload = {
      name: trimmedName,
      description: templateForm.description.trim(),
      salary_mode: "GROSS",
      salary_frequency: "MONTHLY",
      default_target_salary: null,
      balancing_component: templateForm.balancingComponentId
        ? Number(templateForm.balancingComponentId)
        : null,
      is_active:
        templates.find(
          (tpl) => String(tpl.id) === String(editingTemplateId)
        )?.is_active ?? true,
      components: templateForm.rows.map((row) => {
        const method = normalizeCalculationMethod(row.calculationMethod);
        const basis = normalizePercentageBasis(row.percentageBasis);
        const configOverride = row.hasCustomFormula
          ? row.rawConfigOverride || {}
          : {
              calculation_method: method,
              ...(method === "PERCENTAGE" ? { base_components: [basis] } : {}),
            };
        return {
          component_id: Number(row.componentId),
          default_value: String(Number(row.value) || 0),
          calculation_config_override: configOverride,
        };
      }),
    };

    setTemplateSaving(true);
    try {
      if (editingTemplateId !== null && editingTemplateId !== undefined) {
        await patchSalaryTemplate(editingTemplateId, payload);
      } else {
        await createSalaryTemplate(payload);
      }
      setTemplateDrawerOpen(false);
      setEditingTemplateId(null);
      notify(
        "success",
        editingTemplateId
          ? "Salary structure updated. Existing employee salaries remain unchanged."
          : "Salary structure created."
      );
      await loadStructuresAndTemplates(true);
    } catch (error) {
      console.error("Failed to save salary structure:", error);
      setTemplateError(extractDrfError(error, "Unable to save the salary structure."));
    } finally {
      setTemplateSaving(false);
    }
  };

  const deleteTemplate = (templateId) => {
    const template = templates.find(
      (t) => String(t.id) === String(templateId)
    );
    const assignedCount = structures.filter(
      (structure) => String(structure.templateId) === String(templateId)
    ).length;

    if (assignedCount > 0) {
      setConfirmModal({
        open: true,
        title: "Archive Assigned Salary Structure",
        description: `"${template?.name || "This salary structure"}" cannot be deleted because it is assigned to ${assignedCount} employee salary record(s). Archive it instead? Existing employee salaries and payroll history will remain untouched.`,
        confirmText: "Archive Structure",
        variant: "primary",
        loading: false,
        onConfirm: async () => {
          setConfirmModal((prev) => ({ ...prev, loading: true }));
          try {
            const res = await deleteSalaryTemplate(templateId, { archive: true });
            notify(
              "success",
              res?.message || "Salary structure archived. Existing employee salaries remain unchanged."
            );
            setConfirmModal((prev) => ({ ...prev, open: false, loading: false }));
            await loadStructuresAndTemplates();
          } catch (error) {
            console.error("Failed to archive salary structure:", error);
            notify(
              "error",
              error?.response?.data?.error ||
                error?.response?.data?.detail ||
                error?.response?.data?.message ||
                "Unable to archive the salary structure."
            );
            setConfirmModal((prev) => ({ ...prev, open: false, loading: false }));
          }
        },
      });
      return;
    }

    setConfirmModal({
      open: true,
      title: "Delete Salary Structure",
      description: `Are you sure you want to delete "${template?.name || "this structure"}"?`,
      confirmText: "Delete",
      variant: "danger",
      loading: false,
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, loading: true }));
        try {
          const res = await deleteSalaryTemplate(templateId);
          notify("success", res?.message || "Salary structure deleted.");
          setConfirmModal((prev) => ({ ...prev, open: false, loading: false }));
          await loadStructuresAndTemplates();
        } catch (error) {
          console.error("Failed to delete salary structure:", error);
          notify(
            "error",
            error?.response?.data?.error ||
              error?.response?.data?.detail ||
              error?.response?.data?.message ||
              "Unable to delete the salary structure."
          );
          setConfirmModal((prev) => ({ ...prev, open: false, loading: false }));
        }
      },
    });
  };

  const deleteAssignment = (structure) => {
    const employee = employeeMap.get(String(structure.employeeId));
    const empName = getEmployeeName(employee);
    setConfirmModal({
      open: true,
      title: "Delete Employee Salary Assignment",
      description: `Are you sure you want to delete the salary assignment for "${empName}"?`,
      confirmText: "Delete",
      variant: "danger",
      loading: false,
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, loading: true }));
        setDeletingStructureId(structure.id);
        try {
          await deleteSalaryStructure(structure.id);
          notify("success", "Employee salary assignment deleted.");
          setConfirmModal((prev) => ({ ...prev, open: false, loading: false }));
          await loadStructuresAndTemplates();
        } catch (error) {
          console.error("Failed to delete assignment:", error);
          notify(
            "error",
            error?.response?.data?.error ||
              error?.response?.data?.detail ||
              error?.response?.data?.message ||
              "Unable to delete the salary assignment."
          );
          setConfirmModal((prev) => ({ ...prev, open: false, loading: false }));
        } finally {
          setDeletingStructureId(null);
        }
      },
    });
  };

  // Selection & bulk delete
  const isAllSelected = useMemo(
    () =>
      visibleStructures.length > 0 &&
      visibleStructures.every((s) => selectedStructureIds.includes(s.id)),
    [visibleStructures, selectedStructureIds]
  );

  const isSomeSelected = useMemo(
    () =>
      visibleStructures.some((s) => selectedStructureIds.includes(s.id)) &&
      !isAllSelected,
    [visibleStructures, selectedStructureIds, isAllSelected]
  );

  const handleToggleSelect = (id) => {
    setSelectedStructureIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    const visibleIds = visibleStructures.map((s) => s.id);
    if (isAllSelected) {
      setSelectedStructureIds((prev) =>
        prev.filter((id) => !visibleIds.includes(id))
      );
    } else {
      setSelectedStructureIds((prev) =>
        Array.from(new Set([...prev, ...visibleIds]))
      );
    }
  };

  const deleteSelectedStructures = () => {
    const count = selectedStructureIds.length;
    if (count === 0) return;

    setConfirmModal({
      open: true,
      title: "Delete Selected Assignments",
      description: `Are you sure you want to delete ${count} selected salary assignment${
        count > 1 ? "s" : ""
      }?`,
      confirmText: `Delete Selected (${count})`,
      variant: "danger",
      loading: false,
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, loading: true }));
        setBulkDeleting(true);
        try {
          const results = await Promise.allSettled(
            selectedStructureIds.map((id) => deleteSalaryStructure(id))
          );
          const successful = results.filter((r) => r.status === "fulfilled").length;
          const failed = results.filter((r) => r.status === "rejected").length;
          if (successful > 0) {
            notify("success", `Deleted ${successful} assignment(s).`);
          }
          if (failed > 0) {
            notify("error", `Failed to delete ${failed} assignment(s).`);
          }
          setSelectedStructureIds([]);
          setConfirmModal((prev) => ({ ...prev, open: false, loading: false }));
          await loadStructuresAndTemplates();
        } finally {
          setBulkDeleting(false);
        }
      },
    });
  };

  const handleSaveStructureOverride = async (e) => {
    if (e) e.preventDefault();
    if (!editingId || !structOverrideTarget) return;
    const amt = Number(structOverrideAmt);
    if (!Number.isFinite(amt) || amt < 0) {
      notify("error", "Override amount must be a valid non-negative number.");
      return;
    }
    if (!structOverrideReason.trim()) {
      notify("error", "Override reason is required.");
      return;
    }
    setStructOverrideSaving(true);
    try {
      const res = await overrideStructureComponent(editingId, {
        component_id: Number(structOverrideTarget.id),
        overridden_amount: amt,
        reason: structOverrideReason.trim(),
      });
      const updatedRaw = res?.data ?? res;
      if (updatedRaw && updatedRaw.id) {
        const normalizedUpdated = normalizeStructure(updatedRaw, salaryComponents);
        setForm((prev) => ({
          ...prev,
          rows: normalizedUpdated.rows,
          balancingComponentId: normalizedUpdated.balancingComponentId || prev.balancingComponentId,
        }));
      }
      setStructOverrideTarget(null);
      setStructOverrideAmt("");
      setStructOverrideReason("");
      notify("success", `${structOverrideTarget.name} overridden cleanly.`);
      await loadStructuresAndTemplates(true);
    } catch (error) {
      notify(
        "error",
        extractDrfError(error, "Failed to override salary component.")
      );
    } finally {
      setStructOverrideSaving(false);
    }
  };

  const handleRestoreStructureComponent = async (row) => {
    if (!editingId) return;
    setStructOverrideSaving(true);
    try {
      const res = await restoreStructureComponent(editingId, {
        component_id: Number(row.componentId),
        reason: "Restored to automatic calculation",
      });
      const updatedRaw = res?.data ?? res;
      if (updatedRaw && updatedRaw.id) {
        const normalizedUpdated = normalizeStructure(updatedRaw, salaryComponents);
        setForm((prev) => ({
          ...prev,
          rows: normalizedUpdated.rows,
          balancingComponentId: normalizedUpdated.balancingComponentId || prev.balancingComponentId,
        }));
      }
      notify("success", `${row.name} restored to automatic calculation.`);
      await loadStructuresAndTemplates(true);
    } catch (error) {
      notify(
        "error",
        extractDrfError(error, "Failed to restore automatic calculation.")
      );
    } finally {
      setStructOverrideSaving(false);
    }
  };

  const exportStructures = async () => {
    try {
      const blob = await exportSalaryStructures();
      triggerBlobDownload(blob, "ignite_salary_assignments.csv");
      notify("success", "Salary assignments exported.");
    } catch (error) {
      console.error("Failed to export salary assignments:", error);
      notify(
        "error",
        error?.response?.data?.detail ||
          error?.response?.data?.message ||
          "Unable to export salary assignments."
      );
    }
  };

  const currencySymbol = getCurrencySymbol(form.currency);
  const parsedTarget = Number(form.targetSalary);
  const hasValidTargetInput =
    form.targetSalary !== "" && Number.isFinite(parsedTarget) && parsedTarget > 0;

  return (
    <div className="salary-structures-page">
      <PageHeader
        eyebrow="ACCOUNT"
        title={
          activeTab === "structures"
            ? "Salary Structures"
            : "Employee Salary Assignment"
        }
        description={
          activeTab === "structures"
            ? "Create reusable salary structures with custom component percentages and fixed amounts."
            : "Assign a salary structure or individual salary setup to an employee with instant breakdown calculation."
        }
        action={
          <div className="salary-csv-actions">
            {activeTab === "assignments" && canExportPayroll() && (
              <Button variant="secondary" onClick={exportStructures}>
                <Download size={16} />
                Export CSV
              </Button>
            )}

            {activeTab === "structures" && canCreatePayroll() && (
              <Button onClick={() => openTemplateDrawer()}>
                <Plus size={17} />
                Create Salary Structure
              </Button>
            )}

            {activeTab === "assignments" && canCreatePayroll() && (
              <Button
                onClick={() => openCreateDrawer()}
                disabled={employeesLoading || employeeOptions.length === 0}
              >
                <UserPlus size={17} />
                Assign Employee Salary
              </Button>
            )}
          </div>
        }
      />

      <PayrollWorkflowNav />

      {dataError && (
        <div className="salary-page-state" role="alert">
          <h3>Could not load payroll data</h3>
          <p>{dataError}</p>
          <Button variant="secondary" onClick={() => loadStructuresAndTemplates(true)}>
            <RefreshCw size={16} /> Retry
          </Button>
        </div>
      )}

      <div className="salary-summary-grid">
        <Card className="salary-summary-card">
          <div className="salary-summary-card__content">
            <div>
              <span className="salary-summary-card__label">
                Assigned Employees
              </span>
              <strong className="salary-summary-card__value">
                {summary.employeesCovered}
              </strong>
              <span className="salary-summary-card__hint">
                {summary.active} active assignment(s)
              </span>
            </div>
            <span className="salary-summary-card__icon salary-summary-card__icon--blue">
              <Users size={21} />
            </span>
          </div>
        </Card>

        <Card className="salary-summary-card">
          <div className="salary-summary-card__content">
            <div>
              <span className="salary-summary-card__label">
                Salary Structures
              </span>
              <strong className="salary-summary-card__value">
                {templates.length}
              </strong>
              <span className="salary-summary-card__hint">
                Reusable pay templates
              </span>
            </div>
            <span className="salary-summary-card__icon salary-summary-card__icon--teal">
              <Layers size={21} />
            </span>
          </div>
        </Card>

        <Card className="salary-summary-card">
          <div className="salary-summary-card__content">
            <div>
              <span className="salary-summary-card__label">
                Active Monthly Gross
              </span>
              <strong className="salary-summary-card__value">
                {formatCurrency(summary.totalMonthlyGross)}
              </strong>
              <span className="salary-summary-card__hint">
                Across active assignments
              </span>
            </div>
            <span className="salary-summary-card__icon salary-summary-card__icon--green">
              <BadgeCheck size={21} />
            </span>
          </div>
        </Card>

        <Card className="salary-summary-card">
          <div className="salary-summary-card__content">
            <div>
              <span className="salary-summary-card__label">
                Active Monthly CTC
              </span>
              <strong className="salary-summary-card__value">
                {formatCurrency(summary.totalMonthlyCtc)}
              </strong>
              <span className="salary-summary-card__hint">
                Gross + Employer contributions
              </span>
            </div>
            <span className="salary-summary-card__icon salary-summary-card__icon--gold">
              <Wallet size={21} />
            </span>
          </div>
        </Card>
      </div>

      <div className="salary-module-tabs">
        <button
          type="button"
          className={activeTab === "assignments" ? "is-active" : ""}
          onClick={() => setActiveTab("assignments")}
        >
          <Users size={16} /> Employee Salary Assignment
          <span>{structures.length}</span>
        </button>

        <button
          type="button"
          className={activeTab === "structures" ? "is-active" : ""}
          onClick={() => setActiveTab("structures")}
        >
          <Layers size={16} /> Salary Structures
          <span>{templates.length}</span>
        </button>
      </div>

      {activeTab === "assignments" && (
        <Card
          className="salary-structures-card"
          title="Employee Salary Assignments"
          description="Select an employee, pick a Salary Structure (or create an individual one), enter Gross or CTC, and review calculated components."
        >
          <div className="salary-table-toolbar">
            <div className="salary-search">
              <Search size={17} />
              <input
                type="search"
                aria-label="Search employee salary assignments"
                placeholder="Search employee, code, department or structure..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="salary-search__clear"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="salary-table-toolbar__actions">
              <Select
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: "ALL", label: "All statuses" },
                  { value: "ACTIVE", label: "Active" },
                  { value: "UPCOMING", label: "Upcoming" },
                  { value: "INACTIVE", label: "Inactive" },
                  { value: "SUPERSEDED", label: "Superseded" },
                ]}
                placeholder="Filter status"
              />

              {selectedStructureIds.length > 0 && canDeletePayroll() && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={deleteSelectedStructures}
                  disabled={bulkDeleting}
                  className="salary-bulk-delete-btn"
                >
                  <Trash2 size={14} />
                  {bulkDeleting
                    ? "Deleting..."
                    : `Delete Selected (${selectedStructureIds.length})`}
                </Button>
              )}
            </div>
          </div>

          {dataLoading || employeesLoading ? (
            <div className="salary-page-state">
              <span className="salary-loading-spinner" />
              <p>Loading employee salary assignments...</p>
            </div>
          ) : employeesError ? (
            <div className="salary-page-state">
              <div className="salary-page-state__icon">
                <Users size={24} />
              </div>
              <h3>Could not load employees</h3>
              <p>Check your connection and retry.</p>
            </div>
          ) : visibleStructures.length === 0 ? (
            <div className="salary-page-state">
              <div className="salary-page-state__icon">
                <IndianRupee size={25} />
              </div>
              <h3>
                {structures.length === 0
                  ? "No employee salaries assigned yet"
                  : "No matching assignments"}
              </h3>
              <p>
                {structures.length === 0
                  ? "Assign a salary structure or individual salary setup to an employee."
                  : "Try another search term or change the status filter."}
              </p>
              {structures.length === 0 && canCreatePayroll() && (
                <Button
                  onClick={() => openCreateDrawer()}
                  disabled={employeeOptions.length === 0}
                >
                  <UserPlus size={16} />
                  Assign First Employee Salary
                </Button>
              )}
            </div>
          ) : (
            <div className="salary-table-wrapper">
              <table className="salary-table">
                <thead>
                  <tr>
                    <th className="salary-table__checkbox-col">
                      <input
                        type="checkbox"
                        className="salary-table-checkbox"
                        checked={isAllSelected}
                        ref={(input) => {
                          if (input) input.indeterminate = isSomeSelected;
                        }}
                        onChange={handleSelectAll}
                        aria-label="Select all assignments"
                      />
                    </th>
                    <th>Employee</th>
                    <th>Structure</th>
                    <th>Salary Input</th>
                    <th>Effective From</th>
                    <th className="salary-table__amount">Monthly Gross</th>
                    <th className="salary-table__amount">Deductions</th>
                    <th className="salary-table__amount">Net Salary</th>
                    <th className="salary-table__amount">Employer Contrib.</th>
                    <th className="salary-table__amount">Monthly CTC</th>
                    <th>Status</th>
                    <th className="salary-table__action-heading">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleStructures.map((structure) => {
                    const employee = employeeMap.get(String(structure.employeeId));
                    const nums = getAssignmentSummaryNumbers(structure);
                    const status = getStructureStatus(structure);
                    const isSelected = selectedStructureIds.includes(structure.id);

                    return (
                      <tr
                        key={structure.id}
                        className={isSelected ? "is-selected" : ""}
                      >
                        <td className="salary-table__checkbox-col">
                          <input
                            type="checkbox"
                            className="salary-table-checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelect(structure.id)}
                            aria-label={`Select assignment for ${getEmployeeName(employee)}`}
                          />
                        </td>
                        <td>
                          <div className="salary-employee-cell">
                            <span className="salary-employee-avatar">
                              {getEmployeeName(employee)
                                .split(/\s+/)
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((part) => part[0])
                                .join("")
                                .toUpperCase()}
                            </span>
                            <div className="salary-employee-cell__details">
                              <strong>{getEmployeeName(employee)}</strong>
                              <span>
                                {getEmployeeCode(employee)} · {getEmployeeDepartment(employee)}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          {structure.templateName || (
                            <span className="salary-badge-individual">Individual</span>
                          )}
                        </td>
                        <td>
                          <div className="salary-input-meta">
                            <strong>
                              {structure.salaryMode === "CTC" ? "CTC" : "Gross"} ·{" "}
                              {structure.salaryFrequency === "ANNUAL" ? "Yearly" : "Monthly"}
                            </strong>
                            {structure.targetSalary !== "" && (
                              <span>
                                {formatCurrency(structure.targetSalary, structure.currency)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>{formatDate(structure.effectiveDate)}</td>
                        <td className="salary-table__amount salary-table__gross">
                          {formatCurrency(nums.gross, structure.currency)}
                        </td>
                        <td className="salary-table__amount">
                          {formatCurrency(nums.deductions, structure.currency)}
                        </td>
                        <td className="salary-table__amount salary-table__net">
                          {formatCurrency(nums.net, structure.currency)}
                        </td>
                        <td className="salary-table__amount">
                          {formatCurrency(nums.employerContributions, structure.currency)}
                        </td>
                        <td className="salary-table__amount">
                          {formatCurrency(nums.ctc, structure.currency)}
                        </td>
                        <td>
                          <span
                            className={`salary-status salary-status--${status.toLowerCase()}`}
                          >
                            <span />
                            {status}
                          </span>
                        </td>
                        <td className="salary-table__action-cell">
                          <div className="salary-row-actions">
                            {canUpdatePayroll() && (
                              <button
                                type="button"
                                className="salary-action-btn salary-action-btn--edit"
                                onClick={() => openEditDrawer(structure)}
                                title={`Edit salary for ${getEmployeeName(employee)}`}
                              >
                                <Pencil size={13} />
                                <span>Edit</span>
                              </button>
                            )}
                            {canDeletePayroll() && (
                              <button
                                type="button"
                                className="salary-action-btn salary-action-btn--delete"
                                disabled={
                                  deletingStructureId === structure.id || bulkDeleting
                                }
                                onClick={() => deleteAssignment(structure)}
                                title={`Delete assignment for ${getEmployeeName(employee)}`}
                              >
                                <Trash2 size={13} />
                                <span>
                                  {deletingStructureId === structure.id
                                    ? "Deleting..."
                                    : "Delete"}
                                </span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {activeTab === "structures" && (
        <Card
          className="salary-structures-card"
          title="Reusable Salary Structures"
          description="Define structures like Standard Employee, Senior Employee, or Manager. Percentages and fixed amounts belong to each structure. Updating a structure does not alter existing employee salaries."
          headerAction={
            canCreatePayroll() ? (
              <Button onClick={() => openTemplateDrawer()}>
                <Plus size={16} /> Create Salary Structure
              </Button>
            ) : null
          }
        >
          {dataLoading ? (
            <div className="salary-page-state">
              <span className="salary-loading-spinner" />
              <p>Loading salary structures...</p>
            </div>
          ) : templates.length === 0 ? (
            <div className="salary-page-state">
              <div className="salary-page-state__icon">
                <Layers size={24} />
              </div>
              <h3>No salary structures yet</h3>
              <p>
                Create a structure (e.g. Standard Employee) by selecting components and setting each component's percentage or fixed amount.
              </p>
              {canCreatePayroll() && (
                <Button onClick={() => openTemplateDrawer()}>
                  <Plus size={16} /> Create First Salary Structure
                </Button>
              )}
            </div>
          ) : (
            <div className="salary-template-grid">
              {templates.map((template) => (
                <div className="salary-template-card" key={template.id}>
                  <div className="salary-template-card__top">
                    <span className="salary-template-card__icon">
                      <Layers size={20} />
                    </span>
                    <div className="salary-template-card__actions">
                      {canUpdatePayroll() && (
                        <button
                          type="button"
                          aria-label={`Edit ${template.name}`}
                          onClick={() => openTemplateDrawer(template)}
                        >
                          <Pencil size={15} />
                        </button>
                      )}
                      {canDeletePayroll() && (
                        <button
                          type="button"
                          aria-label={`Delete ${template.name}`}
                          onClick={() => deleteTemplate(template.id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3>{template.name}</h3>
                  <p className="salary-template-card__description">
                    {template.description || "Reusable salary structure"}
                  </p>

                  <ul className="salary-template-component-list">
                    {template.rows.map((row) => (
                      <li key={row.componentId}>
                        <span>{row.name}</span>
                        <strong>{formatRowFormula(row)}</strong>
                      </li>
                    ))}
                  </ul>

                  {canCreatePayroll() && (
                    <Button
                      block
                      onClick={() => {
                        setActiveTab("assignments");
                        openCreateDrawer(template.id);
                      }}
                    >
                      <UserPlus size={15} /> Assign to Employee
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* EMPLOYEE SALARY ASSIGNMENT DRAWER */}
      <Drawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setErrors({});
        }}
        title={
          editingId
            ? "Edit Employee Salary Assignment"
            : "Assign Employee Salary"
        }
        description="Choose an employee, select a structure or create an individual setup, and enter Gross or CTC."
        width="700px"
        footer={
          <div className="salary-drawer-footer">
            <Button
              variant="secondary"
              onClick={() => {
                setDrawerOpen(false);
                setErrors({});
              }}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveAssignment}
              loading={saving}
              disabled={
                saving ||
                employeesLoading ||
                employeeOptions.length === 0 ||
                !liveBreakdown.valid
              }
            >
              {editingId ? "Save Salary Changes" : "Save Employee Salary"}
            </Button>
          </div>
        }
      >
        <form
          id="salary-structure-form"
          className="salary-structure-form"
          onSubmit={handleSaveAssignment}
        >
          <div className="salary-form-section">
            <h3>1. Employee &amp; Salary Structure</h3>
            <div className="salary-form-grid">
              <FormField
                label="Employee"
                required
                error={errors.employeeId}
              >
                <Select
                  value={form.employeeId}
                  onChange={handleEmployeeChange}
                  options={employeeOptions}
                  placeholder={
                    employeesLoading ? "Loading employees..." : "Select employee"
                  }
                  disabled={employeesLoading || Boolean(editingId)}
                />
              </FormField>

              <FormField
                label="Salary Structure"
                hint="Select a structure or build an individual setup."
              >
                <Select
                  value={form.templateId}
                  onChange={handleTemplateSelectInAssignment}
                  options={[
                    { value: "", label: "Individual (Custom Structure)" },
                    ...templateOptions,
                  ]}
                  placeholder="Select Salary Structure"
                />
              </FormField>

              <FormField
                label="Effective From"
                required
                error={errors.effectiveDate}
              >
                <DatePicker
                  value={form.effectiveDate}
                  onChange={(value) => updateField("effectiveDate", value)}
                  placeholder="Select start date"
                />
              </FormField>
            </div>
          </div>

          <div className="salary-form-section">
            <h3>2. Target Salary Input</h3>
            <div className="salary-form-grid">
              <FormField label="Salary Input Type" required>
                <Select
                  value={form.salaryMode || "GROSS"}
                  onChange={(value) => updateField("salaryMode", value)}
                  options={[
                    { value: "GROSS", label: "Gross Salary" },
                    { value: "CTC", label: "CTC (Cost to Company)" },
                  ]}
                />
              </FormField>

              <FormField label="Frequency" required>
                <Select
                  value={form.salaryFrequency || "MONTHLY"}
                  onChange={(value) => updateField("salaryFrequency", value)}
                  options={[
                    { value: "MONTHLY", label: "Monthly" },
                    { value: "ANNUAL", label: "Yearly (Annual)" },
                  ]}
                />
              </FormField>

              <FormField
                label={`Target ${
                  form.salaryFrequency === "ANNUAL" ? "Yearly" : "Monthly"
                } ${form.salaryMode === "CTC" ? "CTC" : "Gross Salary"}`}
                required
              >
                <div className="salary-input-with-prefix">
                  <span>{currencySymbol}</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.targetSalary ?? ""}
                    onChange={(e) => updateField("targetSalary", e.target.value)}
                    placeholder="e.g. 40000"
                  />
                </div>
                {hasValidTargetInput && (
                  <small className="salary-mode-explanation">
                    {form.salaryFrequency === "ANNUAL"
                      ? `Monthly equivalent: ${formatCurrency(
                          parsedTarget / 12,
                          form.currency
                        )} / month`
                      : `Yearly equivalent: ${formatCurrency(
                          parsedTarget * 12,
                          form.currency
                        )} / year`}
                  </small>
                )}
              </FormField>
            </div>
          </div>

          <div className="salary-form-section">
            <div className="salary-section-header-inline">
              <div>
                <h3>3. Structure Components</h3>
                <p>
                  {form.templateId && !customizeStructureRows
                    ? "Components from the selected structure calculate automatically."
                    : "Add components and set fixed amounts or percentages for this employee."}
                </p>
              </div>
              {form.templateId && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setCustomizeStructureRows((prev) => !prev)}
                >
                  {customizeStructureRows
                    ? "Done Customizing"
                    : "Customize Components"}
                </Button>
              )}
            </div>

            {(!form.templateId || customizeStructureRows) && (
              <>
                <ComponentRowsEditor
                  rows={form.rows}
                  availableComponents={activeComponents}
                  currency={form.currency}
                  onAddComponent={addRowToAssignment}
                  onUpdateRow={updateAssignmentRow}
                  onRemoveRow={removeAssignmentRow}
                />
                {form.rows.some((r) => normalizeCategory(r.category) === "EARNING") && (
                  <div style={{ marginTop: "0.75rem" }}>
                    <FormField
                      label="Balancing Component (Optional)"
                      hint="Absorbs any remaining Target Gross/CTC balance after fixed and percentage earnings."
                    >
                      <Select
                        value={form.balancingComponentId}
                        onChange={(value) => updateField("balancingComponentId", value)}
                        options={[
                          { value: "", label: "None (Use exact component sum)" },
                          ...form.rows
                            .filter((r) => normalizeCategory(r.category) === "EARNING")
                            .map((r) => ({
                              value: String(r.componentId),
                              label: r.name,
                            })),
                        ]}
                      />
                    </FormField>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="salary-form-section">
            <h3>4. Live Salary Breakdown</h3>

            {!liveBreakdown.valid ? (
              <div className="salary-validation-alert" role="alert">
                <AlertCircle size={17} />
                <span>
                  {liveBreakdown.error ||
                    "Enter target salary and configure valid components to calculate."}
                </span>
              </div>
            ) : (
              <div className="salary-breakdown-live">
                <div className="salary-breakdown-status-ok">
                  <CheckCircle2 size={15} />
                  <span>
                    All components calculated and reconciled for{" "}
                    <strong>
                      {formatCurrency(
                        liveBreakdown.monthlyTargetSalary,
                        form.currency
                      )}
                      /mo
                    </strong>{" "}
                    (
                    {formatCurrency(
                      liveBreakdown.annualTargetSalary,
                      form.currency
                    )}
                    /yr)
                  </span>
                </div>

                <div className="salary-breakdown-table-wrap">
                  <table className="salary-breakdown-table">
                    <thead>
                      <tr>
                        <th>Component</th>
                        <th>Rule</th>
                        <th className="text-right">Monthly</th>
                        <th className="text-right">Yearly</th>
                        {editingId && canUpdatePayroll() && (
                          <th className="text-right">Adjust</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {liveBreakdown.earnings.map((item) => (
                        <tr key={item.componentId}>
                          <td>
                            <strong>{item.name}</strong>
                            {item.isOverridden && (
                              <span className="salary-override-pill">
                                Manual override
                              </span>
                            )}
                          </td>
                          <td>
                            {item.isOverridden
                              ? "Manual override"
                              : formatRowFormula(item, currencySymbol)}
                          </td>
                          <td className="text-right">
                            {formatCurrency(item.monthlyAmount, form.currency)}
                          </td>
                          <td className="text-right">
                            {formatCurrency(item.annualAmount, form.currency)}
                          </td>
                          {editingId && canUpdatePayroll() && (
                            <td className="text-right">
                              <button
                                type="button"
                                className="salary-action-btn salary-action-btn--edit"
                                onClick={() => {
                                  setStructOverrideTarget({
                                    id: item.componentId,
                                    name: item.name,
                                  });
                                  setStructOverrideAmt(String(item.monthlyAmount));
                                  setStructOverrideReason("");
                                }}
                              >
                                Override
                              </button>
                              {item.isOverridden && (
                                <button
                                  type="button"
                                  className="salary-action-btn"
                                  disabled={structOverrideSaving}
                                  onClick={() => handleRestoreStructureComponent(item)}
                                >
                                  Restore
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                      <tr className="salary-breakdown-subtotal">
                        <td colSpan={2}>
                          <strong>Gross Salary</strong>
                        </td>
                        <td className="text-right">
                          <strong>
                            {formatCurrency(
                              liveBreakdown.grossMonthly,
                              form.currency
                            )}
                          </strong>
                        </td>
                        <td className="text-right">
                          <strong>
                            {formatCurrency(
                              liveBreakdown.grossAnnual,
                              form.currency
                            )}
                          </strong>
                        </td>
                        {editingId && canUpdatePayroll() && <td />}
                      </tr>

                      {liveBreakdown.deductions.map((item) => (
                        <tr key={item.componentId}>
                          <td>{item.name} (Deduction)</td>
                          <td>{formatRowFormula(item, currencySymbol)}</td>
                          <td className="text-right salary-text-danger">
                            -{formatCurrency(item.monthlyAmount, form.currency)}
                          </td>
                          <td className="text-right salary-text-danger">
                            -{formatCurrency(item.annualAmount, form.currency)}
                          </td>
                          {editingId && canUpdatePayroll() && <td />}
                        </tr>
                      ))}

                      {liveBreakdown.deductions.length > 0 && (
                        <tr className="salary-breakdown-subtotal">
                          <td colSpan={2}>
                            <strong>Total Employee Deductions</strong>
                          </td>
                          <td className="text-right salary-text-danger">
                            <strong>
                              {formatCurrency(
                                liveBreakdown.deductionsMonthly,
                                form.currency
                              )}
                            </strong>
                          </td>
                          <td className="text-right salary-text-danger">
                            <strong>
                              {formatCurrency(
                                liveBreakdown.deductionsAnnual,
                                form.currency
                              )}
                            </strong>
                          </td>
                          {editingId && canUpdatePayroll() && <td />}
                        </tr>
                      )}

                      <tr className="salary-breakdown-net">
                        <td colSpan={2}>
                          <strong>Employee Net Salary (Take-Home)</strong>
                        </td>
                        <td className="text-right">
                          <strong>
                            {formatCurrency(
                              liveBreakdown.netMonthly,
                              form.currency
                            )}
                          </strong>
                        </td>
                        <td className="text-right">
                          <strong>
                            {formatCurrency(
                              liveBreakdown.netAnnual,
                              form.currency
                            )}
                          </strong>
                        </td>
                        {editingId && canUpdatePayroll() && <td />}
                      </tr>

                      {liveBreakdown.employerContributions.map((item) => (
                        <tr key={item.componentId}>
                          <td>{item.name} (Employer)</td>
                          <td>{formatRowFormula(item, currencySymbol)}</td>
                          <td className="text-right">
                            {formatCurrency(item.monthlyAmount, form.currency)}
                          </td>
                          <td className="text-right">
                            {formatCurrency(item.annualAmount, form.currency)}
                          </td>
                          {editingId && canUpdatePayroll() && <td />}
                        </tr>
                      ))}

                      <tr className="salary-breakdown-ctc">
                        <td colSpan={2}>
                          <strong>Total CTC (Gross + Employer Contributions)</strong>
                        </td>
                        <td className="text-right">
                          <strong>
                            {formatCurrency(
                              liveBreakdown.ctcMonthly,
                              form.currency
                            )}
                          </strong>
                        </td>
                        <td className="text-right">
                          <strong>
                            {formatCurrency(
                              liveBreakdown.ctcAnnual,
                              form.currency
                            )}
                          </strong>
                        </td>
                        {editingId && canUpdatePayroll() && <td />}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {editingId && structOverrideTarget && (
            <div className="salary-form-section salary-override-box">
              <h3>Override Component: {structOverrideTarget.name}</h3>
              <div className="salary-form-grid">
                <FormField label="Overridden Monthly Amount" required>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="salary-form-input"
                    value={structOverrideAmt}
                    onChange={(e) => setStructOverrideAmt(e.target.value)}
                  />
                </FormField>
                <FormField label="Reason for Override" required>
                  <input
                    type="text"
                    className="salary-form-input"
                    value={structOverrideReason}
                    onChange={(e) => setStructOverrideReason(e.target.value)}
                    placeholder="Reason for manual adjustment..."
                  />
                </FormField>
              </div>
              <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveStructureOverride}
                  loading={structOverrideSaving}
                >
                  Save Override
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setStructOverrideTarget(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          <details className="salary-advanced-details">
            <summary>Dates, Status, Payment &amp; Statutory Details (Optional)</summary>
            <div className="salary-advanced-details__content">
              <div className="salary-form-grid">
                <FormField label="Effective To" error={errors.effectiveTo}>
                  <DatePicker
                    value={form.effectiveTo}
                    onChange={(value) => updateField("effectiveTo", value)}
                    placeholder="Ongoing"
                  />
                </FormField>
                <FormField label="Status">
                  <Select
                    value={form.status}
                    onChange={(value) => updateField("status", value)}
                    options={STATUS_OPTIONS}
                  />
                </FormField>
                <FormField label="Currency">
                  <Select
                    value={form.currency}
                    onChange={(value) => updateField("currency", value)}
                    options={CURRENCY_OPTIONS}
                  />
                </FormField>
                <FormField label="Payment Method">
                  <Select
                    value={form.paymentMethod}
                    onChange={(value) => updateField("paymentMethod", value)}
                    options={PAYMENT_METHOD_OPTIONS}
                  />
                </FormField>
                <FormField label="Bank Name">
                  <input
                    type="text"
                    className="salary-form-input"
                    value={form.bankName}
                    onChange={(e) => updateField("bankName", e.target.value)}
                    placeholder="e.g. HDFC Bank"
                  />
                </FormField>
                <FormField label="Account Number" error={errors.accountNumber}>
                  <input
                    type="text"
                    className="salary-form-input"
                    value={form.accountNumber}
                    onChange={(e) => updateField("accountNumber", e.target.value)}
                    maxLength={34}
                  />
                </FormField>
                <FormField label="IFSC Code" error={errors.ifscCode}>
                  <input
                    type="text"
                    className="salary-form-input"
                    value={form.ifscCode}
                    onChange={(e) =>
                      updateField("ifscCode", e.target.value.toUpperCase())
                    }
                    maxLength={11}
                  />
                </FormField>
                <FormField label="PAN Number" error={errors.panNumber}>
                  <input
                    type="text"
                    className="salary-form-input"
                    value={form.panNumber}
                    onChange={(e) =>
                      updateField("panNumber", e.target.value.toUpperCase())
                    }
                    maxLength={10}
                  />
                </FormField>
                <FormField label="UAN Number" error={errors.uanNumber}>
                  <input
                    type="text"
                    className="salary-form-input"
                    value={form.uanNumber}
                    onChange={(e) =>
                      updateField("uanNumber", e.target.value.replace(/\D/g, ""))
                    }
                    maxLength={12}
                  />
                </FormField>
              </div>
            </div>
          </details>

          {errors.form && (
            <p className="salary-bulk-error" role="alert">
              {errors.form}
            </p>
          )}
        </form>
      </Drawer>

      {/* REUSABLE SALARY STRUCTURE (TEMPLATE) DRAWER */}
      <Drawer
        open={templateDrawerOpen}
        onClose={() => setTemplateDrawerOpen(false)}
        title={
          editingTemplateId
            ? "Edit Salary Structure"
            : "Create Salary Structure"
        }
        description="Select components and set each component's fixed amount or percentage."
        width="660px"
        footer={
          <div className="salary-drawer-footer">
            <Button
              variant="secondary"
              onClick={() => setTemplateDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={saveTemplate} disabled={templateSaving}>
              {templateSaving
                ? "Saving..."
                : editingTemplateId
                  ? "Save Structure"
                  : "Create Structure"}
            </Button>
          </div>
        }
      >
        <form className="salary-structure-form" onSubmit={saveTemplate}>
          <FormField label="Structure Name" required>
            <input
              className="salary-template-text-input"
              value={templateForm.name}
              onChange={(event) => {
                setTemplateForm((current) => ({
                  ...current,
                  name: event.target.value,
                }));
                setTemplateError("");
              }}
              placeholder="e.g. Standard Employee, Senior Employee, Manager"
              maxLength={80}
            />
          </FormField>

          <FormField label="Description">
            <input
              className="salary-template-text-input"
              value={templateForm.description}
              onChange={(event) =>
                setTemplateForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              placeholder="e.g. Standard monthly pay structure"
              maxLength={200}
            />
          </FormField>

          <div className="salary-form-section">
            <h3>Structure Components</h3>
            <p>
              Add components and configure their fixed amounts or percentages for this structure.
            </p>

            {activeComponents.length === 0 ? (
              <div className="salary-page-state">
                <p>
                  No active salary components found. Add components in Payroll Settings first.
                </p>
              </div>
            ) : (
              <>
                <ComponentRowsEditor
                  rows={templateForm.rows}
                  availableComponents={activeComponents}
                  currency="INR"
                  onAddComponent={addRowToTemplate}
                  onUpdateRow={updateTemplateRow}
                  onRemoveRow={removeTemplateRow}
                />
                {templateForm.rows.some((r) => normalizeCategory(r.category) === "EARNING") && (
                  <div style={{ marginTop: "0.75rem" }}>
                    <FormField
                      label="Balancing Component (Optional)"
                      hint="Auto-calculates any remainder to match Target Gross or CTC."
                    >
                      <Select
                        value={templateForm.balancingComponentId}
                        onChange={(value) =>
                          setTemplateForm((prev) => ({
                            ...prev,
                            balancingComponentId: value,
                          }))
                        }
                        options={[
                          { value: "", label: "None" },
                          ...templateForm.rows
                            .filter((r) => normalizeCategory(r.category) === "EARNING")
                            .map((r) => ({
                              value: String(r.componentId),
                              label: r.name,
                            })),
                        ]}
                      />
                    </FormField>
                  </div>
                )}
              </>
            )}
          </div>

          {templateForm.rows.length > 0 && (
            <div className="salary-form-section">
              <div className="salary-section-header-inline">
                <div>
                  <h3>Quick Test Preview</h3>
                  <p>Check calculated amounts using a sample monthly Gross Salary.</p>
                </div>
                <div className="salary-input-with-prefix" style={{ width: "170px" }}>
                  <span>₹</span>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={templateForm.sampleSalary}
                    onChange={(e) =>
                      setTemplateForm((prev) => ({
                        ...prev,
                        sampleSalary: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              {templateSampleBreakdown.valid ? (
                <div className="salary-calculation-panel">
                  {[
                    ...templateSampleBreakdown.earnings,
                    ...templateSampleBreakdown.deductions,
                    ...templateSampleBreakdown.employerContributions,
                  ].map((item) => (
                    <div key={item.componentId}>
                      <span>
                        {item.name} ({formatRowFormula(item)})
                      </span>
                      <strong>{formatCurrency(item.monthlyAmount)}</strong>
                    </div>
                  ))}
                  <div className="salary-calculation-panel__net">
                    <span>Gross / Net / CTC</span>
                    <strong>
                      {formatCurrency(templateSampleBreakdown.grossMonthly)} /{" "}
                      {formatCurrency(templateSampleBreakdown.netMonthly)} /{" "}
                      {formatCurrency(templateSampleBreakdown.ctcMonthly)}
                    </strong>
                  </div>
                </div>
              ) : (
                <p className="salary-bulk-error">
                  {templateSampleBreakdown.error}
                </p>
              )}
            </div>
          )}

          {(templateRowError || templateError) && (
            <p className="salary-bulk-error" role="alert">
              {templateError || templateRowError}
            </p>
          )}

          <p className="salary-form-footnote">
            Updating a structure applies to future assignments only. Existing employee salaries remain unchanged.
          </p>
        </form>
      </Drawer>

      <ConfirmModal
        open={confirmModal.open}
        onClose={() => {
          if (!confirmModal.loading) {
            setConfirmModal((prev) => ({ ...prev, open: false }));
          }
        }}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        description={confirmModal.description}
        confirmText={confirmModal.confirmText}
        variant={confirmModal.variant || "danger"}
        loading={confirmModal.loading}
      />
    </div>
  );
};

export default SalaryStructures;
