import assert from "node:assert/strict";
import test from "node:test";

import {
  computeVisibleTaskCounts,
  filterEmployeeTeamTasks,
  isTaskAssignedToEmployee,
  resolveCurrentEmployeeId,
} from "./teamTaskWidgetUtils.js";

test("filters tasks strictly to those assigned to the logged-in employee", () => {
  const currentUser = { id: 5, employee_id: 42, email: "alice@example.com" };
  const tasks = [
    { id: 1, teamId: 10, title: "My To Do", status: "To Do", assignedTo: 42 },
    { id: 2, teamId: 10, title: "My In Progress", status: "In Progress", assigned_to: 42 },
    // User.id === 5 must NOT match another employee whose Employee.id === 5
    { id: 3, teamId: 10, title: "Bob Task", status: "To Do", assignedTo: 5 },
    { id: 4, teamId: 10, title: "Unassigned Task", status: "In Progress", assignedTo: null },
    // Different team when allowedTeamIds is enforced
    { id: 5, teamId: 99, title: "Other Team Task", status: "To Do", assignedTo: 42 },
  ];

  const filtered = filterEmployeeTeamTasks(tasks, {
    currentUser,
    allowedTeamIds: new Set(["10"]),
  });

  assert.deepEqual(
    filtered.map((t) => t.id),
    [1, 2]
  );
});

test("uses authoritative user_permissions.is_assignee when provided by backend", () => {
  const currentUser = { id: 1, employee_id: 42 };
  const myTask = {
    id: 10,
    teamId: 1,
    assignedTo: 42,
    user_permissions: { is_assignee: true },
  };
  const colleagueTask = {
    id: 11,
    teamId: 1,
    assignedTo: 77,
    user_permissions: { is_assignee: false },
  };

  assert.equal(isTaskAssignedToEmployee(myTask, currentUser), true);
  assert.equal(isTaskAssignedToEmployee(colleagueTask, currentUser), false);
});

test("resolves employee ID from employees list when user object omits employee_id", () => {
  const user = { id: 99, email: "maya@example.com" };
  const employees = [
    { id: 12, user_id: 88, email: "other@example.com" },
    { id: 34, user_id: 99, email: "maya@example.com" },
  ];

  assert.equal(resolveCurrentEmployeeId(user, employees), 34);
  assert.equal(
    isTaskAssignedToEmployee({ id: 7, assignedTo: 34 }, user, employees),
    true
  );
  assert.equal(
    isTaskAssignedToEmployee({ id: 8, assignedTo: 99 }, user, employees),
    false
  );
});

test("computeVisibleTaskCounts fits tasks independently within split card height", () => {
  // Split mode: columnsHeight = 197, headerHeight = 26 -> listBudget = 171
  // 3 rows * 46 = 138 <= 171 (no indicator needed);
  // 8 rows * 46 = 368 > 171 -> reserves 26px -> floor((171 - 26) / 46) = 3 visible + 5 more
  const counts = computeVisibleTaskCounts({
    inProgressCount: 8,
    todoCount: 3,
    columnsHeight: 197,
    isSplit: true,
    headerHeight: 26,
    rowHeight: 46,
    moreIndicatorHeight: 26,
  });

  assert.deepEqual(counts, {
    inProgressVisible: 3,
    todoVisible: 3,
  });
});

test("computeVisibleTaskCounts donates unused stacked budget from short section to long section", () => {
  // Stacked mode: columnsHeight = 309, sectionGap = 12 -> usableTotal = 297, halfBudget = 148.5
  // In Progress has 1 task (26 + 46 = 72 < 148.5), donating remainder -> To Do gets 225 (199 list)
  // To Do with 10 tasks reserves 26 -> floor((199 - 26) / 46) = 3 visible + 7 more
  const counts = computeVisibleTaskCounts({
    inProgressCount: 1,
    todoCount: 10,
    columnsHeight: 309,
    isSplit: false,
    headerHeight: 26,
    rowHeight: 46,
    moreIndicatorHeight: 26,
    sectionGap: 12,
  });

  assert.deepEqual(counts, {
    inProgressVisible: 1,
    todoVisible: 3,
  });
});

test("computeVisibleTaskCounts adapts to taller mobile wrapped rows", () => {
  const counts = computeVisibleTaskCounts({
    inProgressCount: 5,
    todoCount: 5,
    columnsHeight: 309,
    isSplit: false,
    headerHeight: 26,
    rowHeight: 62,
    moreIndicatorHeight: 26,
    sectionGap: 12,
  });

  assert.deepEqual(counts, {
    inProgressVisible: 1,
    todoVisible: 1,
  });
});
