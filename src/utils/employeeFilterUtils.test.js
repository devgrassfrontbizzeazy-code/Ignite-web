import test from "node:test";
import assert from "node:assert/strict";

import {
  buildFieldSalesMatcher,
  calculateEmployeeStats,
  clearCachedFieldSalesEmployees,
  excludeFieldSalesEmployees,
  extractFieldSalesList,
  getCachedFieldSalesEmployees,
  getFieldSalesTenantKey,
  isFieldSalesEmployeeRecord,
  setCachedFieldSalesEmployees,
} from "./employeeFilterUtils.js";

test("extractFieldSalesList supports array and wrapped API responses", () => {
  const sample = [{ id: 1 }, { id: 2 }];
  assert.deepEqual(extractFieldSalesList(sample), sample);
  assert.deepEqual(extractFieldSalesList({ success: true, data: sample }), sample);
  assert.deepEqual(extractFieldSalesList({ results: sample }), sample);
  assert.deepEqual(extractFieldSalesList({ employees: sample }), sample);
  assert.deepEqual(extractFieldSalesList(null), []);
  assert.deepEqual(extractFieldSalesList({}), []);
});

test("excludeFieldSalesEmployees removes all Field Sales employees by linked employee_id, user_id, email, or employee_code", () => {
  const allEmployees = [
    {
      id: 10,
      user_id: 100,
      email: "hrms.dev@company.com",
      employee_code: "EMP-010",
      department: { name: "Engineering", department_code: "ENG" },
      employment_status: "Active",
    },
    {
      id: 11,
      user_id: 101,
      email: "hrms.sales@company.com",
      employee_code: "EMP-011",
      department: { name: "Sales", department_code: "SALES" },
      employment_status: "Active",
    },
    {
      id: 12,
      user_id: 201,
      email: "fs.byid@company.com",
      employee_code: "EMP-012",
      department: { name: "Sales", department_code: "SALES" },
      employment_status: "Active",
    },
    {
      id: 13,
      user_id: 202,
      email: "fs.byemail@company.com",
      employee_code: "EMP-013",
      department: { name: "Sales", department_code: "SALES" },
      employment_status: "Inactive",
    },
    {
      id: 14,
      user_id: 203,
      email: "different@company.com",
      employee_code: "FS-014",
      department: { name: "Sales", department_code: "SALES" },
      employment_status: "Active",
    },
    {
      id: 15,
      user_id: 204,
      email: "fs.byuser@company.com",
      employee_code: "EMP-015",
      department: { name: "Sales", department_code: "SALES" },
      employment_status: "Active",
    },
  ];

  const fieldSalesEmployees = [
    // PK id=10 collides with HRMS emp id=10, but linked employee_id is 12 -> must NOT exclude emp 10!
    { id: 10, employee_id: 12, employee: 12, email: "other-alias@company.com", employee_code: "FS-999" },
    { id: 20, employee_id: null, email: "  FS.ByEmail@Company.COM ", employee_code: "FS-020" },
    { id: 21, employee_id: null, email: "alt@company.com", employee_code: "fs-014" },
    { id: 22, employee_id: null, user_id: 204, email: "user-alias@company.com", employee_code: "FS-022" },
  ];

  const result = excludeFieldSalesEmployees(allEmployees, fieldSalesEmployees);
  assert.deepEqual(
    result.map((e) => e.id),
    [10, 11],
  );
});

test("isFieldSalesEmployeeRecord handles intrinsic Field Sales flags when FS list is unavailable", () => {
  const matcher = buildFieldSalesMatcher([]);

  assert.equal(
    isFieldSalesEmployeeRecord({ id: 1, is_field_sales: true }, matcher),
    true,
  );
  assert.equal(
    isFieldSalesEmployeeRecord({ id: 2, isFieldSales: true }, matcher),
    true,
  );
  assert.equal(
    isFieldSalesEmployeeRecord({ id: 3, field_sales_profile: { id: 5 } }, matcher),
    true,
  );
  assert.equal(
    isFieldSalesEmployeeRecord(
      { id: 4, department: { name: "Field Sales", department_code: "FS" } },
      matcher,
    ),
    true,
  );
  assert.equal(
    isFieldSalesEmployeeRecord(
      { id: 5, department_name: "field sales" },
      matcher,
    ),
    true,
  );
  assert.equal(
    isFieldSalesEmployeeRecord({ id: 6, workspace: "field_sales" }, matcher),
    true,
  );
  // Pure HRMS employee in Sales department without FS profile/match stays in HRMS
  assert.equal(
    isFieldSalesEmployeeRecord(
      { id: 7, department: { name: "Sales", department_code: "SALES" } },
      matcher,
    ),
    false,
  );
});

test("calculateEmployeeStats matches filtered HRMS employee counts strictly", () => {
  const allEmployees = [
    {
      id: 1,
      employment_status: "Active",
      employment_type: "Full Time",
      invitation_status: "ACCEPTED",
    },
    {
      id: 2,
      employment_status: "Inactive",
      employment_type: "Contract",
      invitation_status: "PENDING",
    },
    {
      id: 3,
      employment_status: "Active",
      employment_type: "Full Time",
      invitation_status: "SENT",
      department: { name: "Field Sales", department_code: "FS" },
    },
  ];

  const hrmsOnly = excludeFieldSalesEmployees(allEmployees, []);
  const stats = calculateEmployeeStats(hrmsOnly);

  assert.deepEqual(stats, {
    total: 2,
    active: 1,
    inactive: 1,
    contract: 1,
    pending: 1,
  });
});

test("tenant-scoped Field Sales cache isolates different companies/users", () => {
  clearCachedFieldSalesEmployees();

  const keyA = getFieldSalesTenantKey({ id: 1, company_id: 100 });
  const keyB = getFieldSalesTenantKey({ id: 2, company_id: 200 });

  assert.equal(getCachedFieldSalesEmployees(keyA), null);
  setCachedFieldSalesEmployees(keyA, [{ id: 1, employee_id: 50 }]);

  assert.deepEqual(getCachedFieldSalesEmployees(keyA), [{ id: 1, employee_id: 50 }]);
  assert.equal(getCachedFieldSalesEmployees(keyB), null);

  clearCachedFieldSalesEmployees();
});
