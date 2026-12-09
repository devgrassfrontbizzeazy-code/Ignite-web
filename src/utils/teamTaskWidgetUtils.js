/**
 * Helpers for filtering Team Tasks to the logged-in employee and computing
 * how many tasks fit per section within the dashboard card's available height.
 */

const getStoredUser = () => {
  if (typeof localStorage === "undefined") {
    return {};
  }
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
};

/**
 * Resolves the logged-in user's Employee ID without confusing User.id with Employee.id.
 */
export const resolveCurrentEmployeeId = (currentUser = null, employees = []) => {
  const user = currentUser || getStoredUser();

  const directEmployeeId =
    user?.employee_id ??
    user?.employeeId ??
    user?.employee?.id ??
    null;

  if (directEmployeeId !== null && directEmployeeId !== undefined && directEmployeeId !== "") {
    return directEmployeeId;
  }

  if (Array.isArray(employees) && employees.length > 0 && user) {
    const userId = user.id ?? user.user_id ?? null;
    const userEmail = String(user.email || "").trim().toLowerCase();

    const matched = employees.find((emp) => {
      if (!emp || typeof emp !== "object") return false;
      const empUserId = emp.user_id ?? (typeof emp.user === "object" ? emp.user?.id : emp.user);
      if (userId !== null && userId !== undefined && empUserId !== null && empUserId !== undefined) {
        if (String(empUserId) === String(userId)) {
          return true;
        }
      }
      const empEmail = String(emp.email || "").trim().toLowerCase();
      return Boolean(userEmail && empEmail && empEmail === userEmail);
    });

    if (matched) {
      return matched.id ?? matched.employee_id ?? matched.employeeId ?? null;
    }
  }

  return null;
};

/**
 * Determines whether a task is specifically assigned to the logged-in employee.
 */
export const isTaskAssignedToEmployee = (
  task,
  currentUser = null,
  employees = []
) => {
  if (!task || typeof task !== "object") {
    return false;
  }

  // Authoritative backend flag computed per-request in TaskSerializer
  if (
    task.user_permissions &&
    typeof task.user_permissions.is_assignee === "boolean"
  ) {
    return task.user_permissions.is_assignee;
  }

  const user = currentUser || getStoredUser();
  const currentEmployeeId = resolveCurrentEmployeeId(user, employees);

  const assignedId =
    task.assignedTo ??
    task.assigned_to_id ??
    (task.assigned_to && typeof task.assigned_to === "object"
      ? task.assigned_to.id
      : task.assigned_to) ??
    task.assigned_to_details?.id ??
    task.assignee?.id ??
    null;

  if (
    currentEmployeeId !== null &&
    currentEmployeeId !== undefined &&
    currentEmployeeId !== "" &&
    assignedId !== null &&
    assignedId !== undefined &&
    assignedId !== ""
  ) {
    return String(assignedId) === String(currentEmployeeId);
  }

  const userEmail = String(user?.email || "").trim().toLowerCase();
  const assigneeEmail = String(
    task.assigned_to_details?.email ||
    task.assignee?.email ||
    ""
  ).trim().toLowerCase();

  if (userEmail && assigneeEmail) {
    return userEmail === assigneeEmail;
  }

  return false;
};

/**
 * Filters tasks to only those assigned to the logged-in employee, while
 * respecting team visibility when `allowedTeamIds` is provided.
 */
export const filterEmployeeTeamTasks = (
  tasks = [],
  { currentUser = null, employees = [], allowedTeamIds = null } = {}
) => {
  if (!Array.isArray(tasks) || tasks.length === 0) {
    return [];
  }

  return tasks.filter((task) => {
    if (!isTaskAssignedToEmployee(task, currentUser, employees)) {
      return false;
    }

    if (allowedTeamIds instanceof Set && task?.teamId !== null && task?.teamId !== undefined && task?.teamId !== "") {
      return allowedTeamIds.has(String(task.teamId));
    }

    return true;
  });
};

const computeSectionFitCount = ({
  totalCount,
  sectionBudgetHeight,
  headerHeight,
  rowHeight,
  moreIndicatorHeight,
}) => {
  if (totalCount <= 0) {
    return 0;
  }

  const availableListHeight = Math.max(0, sectionBudgetHeight - headerHeight);
  const safeRowHeight = Math.max(1, rowHeight);

  if (totalCount * safeRowHeight <= availableListHeight) {
    return totalCount;
  }

  const heightWithIndicator = Math.max(0, availableListHeight - moreIndicatorHeight);
  return Math.max(1, Math.min(totalCount, Math.floor(heightWithIndicator / safeRowHeight)));
};

/**
 * Computes independent visible counts for In Progress and To Do sections
 * based on the available height of the columns container.
 */
export const computeVisibleTaskCounts = ({
  inProgressCount = 0,
  todoCount = 0,
  columnsHeight = 192,
  isSplit = true,
  headerHeight = 26,
  rowHeight = 46,
  moreIndicatorHeight = 26,
  sectionGap = 12,
} = {}) => {
  if (inProgressCount <= 0 && todoCount <= 0) {
    return { inProgressVisible: 0, todoVisible: 0 };
  }

  if (isSplit || inProgressCount === 0 || todoCount === 0) {
    return {
      inProgressVisible: computeSectionFitCount({
        totalCount: inProgressCount,
        sectionBudgetHeight: columnsHeight,
        headerHeight,
        rowHeight,
        moreIndicatorHeight,
      }),
      todoVisible: computeSectionFitCount({
        totalCount: todoCount,
        sectionBudgetHeight: columnsHeight,
        headerHeight,
        rowHeight,
        moreIndicatorHeight,
      }),
    };
  }

  // Stacked vertical layout with both sections visible:
  // Allocate each section half of the vertical budget, donating unused space
  // if one section has fewer tasks than its half.
  const usableTotal = Math.max(0, columnsHeight - sectionGap);
  const halfBudget = usableTotal / 2;
  const inProgressDesired = headerHeight + inProgressCount * rowHeight;
  const todoDesired = headerHeight + todoCount * rowHeight;

  let inProgressBudget = halfBudget;
  let todoBudget = halfBudget;

  if (inProgressDesired < halfBudget && todoDesired > halfBudget) {
    inProgressBudget = inProgressDesired;
    todoBudget = usableTotal - inProgressDesired;
  } else if (todoDesired < halfBudget && inProgressDesired > halfBudget) {
    todoBudget = todoDesired;
    inProgressBudget = usableTotal - todoDesired;
  }

  return {
    inProgressVisible: computeSectionFitCount({
      totalCount: inProgressCount,
      sectionBudgetHeight: inProgressBudget,
      headerHeight,
      rowHeight,
      moreIndicatorHeight,
    }),
    todoVisible: computeSectionFitCount({
      totalCount: todoCount,
      sectionBudgetHeight: todoBudget,
      headerHeight,
      rowHeight,
      moreIndicatorHeight,
    }),
  };
};
