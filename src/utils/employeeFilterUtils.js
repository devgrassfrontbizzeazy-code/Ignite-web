const FIELD_SALES_IDENTIFIERS = new Set(["field_sales", "field sales", "fieldsales"]);

const cachedFieldSalesByTenant = new Map();

const normalizeText = (value) => String(value ?? "").trim().toLowerCase();

const extractRelationId = (value) => {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "object") {
    const nested = value.id ?? value.pk ?? null;
    return nested === null || nested === undefined || nested === ""
      ? null
      : String(nested).trim();
  }
  return String(value).trim();
};

export const extractFieldSalesList = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.results)) return response.results;
  if (Array.isArray(response?.employees)) return response.employees;
  return [];
};

export const getFieldSalesTenantKey = (user) => {
  const companyId =
    user?.company_id ??
    user?.company?.id ??
    (typeof user?.company === "string" || typeof user?.company === "number"
      ? user.company
      : null);
  const userId = user?.id ?? user?.user_id ?? null;
  return `${companyId ?? "default"}:${userId ?? "anon"}`;
};

export const getCachedFieldSalesEmployees = (tenantKey = "default:anon") => {
  return cachedFieldSalesByTenant.has(tenantKey)
    ? cachedFieldSalesByTenant.get(tenantKey)
    : null;
};

export const setCachedFieldSalesEmployees = (tenantKey = "default:anon", list = []) => {
  if (!Array.isArray(list)) return;
  cachedFieldSalesByTenant.set(tenantKey, list);
};

export const clearCachedFieldSalesEmployees = (tenantKey) => {
  if (tenantKey) {
    cachedFieldSalesByTenant.delete(tenantKey);
    return;
  }
  cachedFieldSalesByTenant.clear();
};

/**
 * Builds lookup sets from FieldSalesEmployee records without using FieldSalesEmployee.id,
 * preventing primary-key collisions with unrelated HRMS Employee rows.
 */
export const buildFieldSalesMatcher = (fieldSalesEmployees = []) => {
  const linkedEmployeeIds = new Set();
  const userIds = new Set();
  const emails = new Set();
  const employeeCodes = new Set();

  if (!Array.isArray(fieldSalesEmployees)) {
    return { linkedEmployeeIds, userIds, emails, employeeCodes };
  }

  for (const fsEmp of fieldSalesEmployees) {
    if (!fsEmp || typeof fsEmp !== "object") continue;

    const linkedEmployeeId =
      extractRelationId(fsEmp.employee_id) ?? extractRelationId(fsEmp.employee);
    if (linkedEmployeeId) linkedEmployeeIds.add(linkedEmployeeId);

    const userId =
      extractRelationId(fsEmp.user_id) ?? extractRelationId(fsEmp.user);
    if (userId) userIds.add(userId);

    const email = normalizeText(fsEmp.email);
    if (email) emails.add(email);

    const code = normalizeText(fsEmp.employee_code ?? fsEmp.employeeCode);
    if (code) employeeCodes.add(code);
  }

  return { linkedEmployeeIds, userIds, emails, employeeCodes };
};

export const isFieldSalesEmployeeRecord = (employee, matcherOrList = null) => {
  if (!employee || typeof employee !== "object") return false;

  if (employee.is_field_sales === true || employee.isFieldSales === true) {
    return true;
  }

  if (
    employee.field_sales_profile ||
    employee.fieldSalesProfile ||
    employee.field_sales_id ||
    employee.fieldSalesId
  ) {
    return true;
  }

  const workspaceTags = [
    employee.workspace,
    employee.module,
    employee.employee_category,
    employee.employeeCategory,
    employee.category,
  ];
  if (workspaceTags.some((tag) => FIELD_SALES_IDENTIFIERS.has(normalizeText(tag)))) {
    return true;
  }

  const deptCode = normalizeText(
    employee.department_code ??
      employee.departmentCode ??
      employee.department?.department_code ??
      employee.department?.code,
  );
  const deptName = normalizeText(
    employee.department_name ??
      employee.departmentName ??
      (typeof employee.department === "string"
        ? employee.department
        : employee.department?.name),
  );
  if (deptCode === "fs" || deptName === "field sales") {
    return true;
  }

  const matcher = Array.isArray(matcherOrList)
    ? buildFieldSalesMatcher(matcherOrList)
    : matcherOrList;

  if (!matcher) return false;

  const empId = extractRelationId(employee.id);
  if (empId && matcher.linkedEmployeeIds?.has(empId)) {
    return true;
  }

  const userId =
    extractRelationId(employee.user_id) ?? extractRelationId(employee.user);
  if (userId && matcher.userIds?.has(userId)) {
    return true;
  }

  const email = normalizeText(employee.email);
  if (email && matcher.emails?.has(email)) {
    return true;
  }

  const empCode = normalizeText(employee.employee_code ?? employee.employeeCode);
  if (empCode && matcher.employeeCodes?.has(empCode)) {
    return true;
  }

  return false;
};

export const excludeFieldSalesEmployees = (
  employees = [],
  fieldSalesEmployees = [],
) => {
  if (!Array.isArray(employees)) return [];
  const matcher = buildFieldSalesMatcher(fieldSalesEmployees);
  return employees.filter((emp) => !isFieldSalesEmployeeRecord(emp, matcher));
};

export const calculateEmployeeStats = (employees = []) => {
  if (!Array.isArray(employees)) {
    return { total: 0, active: 0, inactive: 0, contract: 0, pending: 0 };
  }

  let active = 0;
  let inactive = 0;
  let contract = 0;
  let pending = 0;

  for (const emp of employees) {
    const status = normalizeText(emp?.employment_status ?? emp?.employmentStatus);
    const empType = normalizeText(emp?.employment_type ?? emp?.employmentType);
    const invitation = normalizeText(
      emp?.invitation_status ?? emp?.invitationStatus,
    );

    if (status === "active") active += 1;
    if (status === "inactive") inactive += 1;
    if (empType === "contract") contract += 1;
    if (invitation === "pending" || invitation === "sent") pending += 1;
  }

  return {
    total: employees.length,
    active,
    inactive,
    contract,
    pending,
  };
};
