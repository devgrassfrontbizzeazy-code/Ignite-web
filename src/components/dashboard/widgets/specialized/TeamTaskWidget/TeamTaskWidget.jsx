import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Circle, Clock3 } from "lucide-react";

import DashboardWidget from "../../../DashboardWidget/DashboardWidget";
import {
  computeVisibleTaskCounts,
  filterEmployeeTeamTasks,
} from "../../../../../utils/teamTaskWidgetUtils";
import "./TeamTaskWidget.css";

const SPLIT_BREAKPOINT_PX = 540;
const DEFAULT_SPLIT_COLUMNS_HEIGHT = 197;
const DEFAULT_STACKED_COLUMNS_HEIGHT = 309;
const DEFAULT_ROW_HEIGHT = 46;
const DEFAULT_HEADER_HEIGHT = 26;
const DEFAULT_MORE_HEIGHT = 26;
const DEFAULT_SECTION_GAP = 12;

const formatDueDate = (date) => {
  if (!date) return "No deadline";

  const taskDate = new Date(date);
  if (Number.isNaN(taskDate.getTime())) {
    return "No deadline";
  }

  const today = new Date();

  const isToday =
    taskDate.getFullYear() === today.getFullYear() &&
    taskDate.getMonth() === today.getMonth() &&
    taskDate.getDate() === today.getDate();

  if (isToday) {
    return "Today";
  }

  return taskDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
};

const getTasksByStatus = (tasks, status) =>
  tasks.filter((task) => task?.status === status);

const TaskRow = ({ task, onSelect }) => {
  const isCompleted = task?.status === "Completed";
  const title = task?.title || "Untitled task";

  return (
    <button
      type="button"
      className="team-tasks__row"
      onClick={() => onSelect?.(task)}
      title={title}
    >
      <div className="team-tasks__task-icon">
        {isCompleted ? <CheckCircle2 size={16} /> : <Circle size={16} />}
      </div>

      <div className="team-tasks__task-info">
        <strong>{title}</strong>

        <span>
          {task?.team_name || task?.teamName || "Team task"}
        </span>
      </div>

      <div className="team-tasks__deadline">
        <Clock3 size={13} />
        <span>{formatDueDate(task?.due_date || task?.dueDate)}</span>
      </div>
    </button>
  );
};

const TaskSection = ({
  title,
  dotClassName,
  tasks,
  visibleCount,
  keyPrefix,
  onSelectTask,
  onViewAll,
}) => {
  if (tasks.length === 0) {
    return null;
  }

  const clampedVisible = Math.max(1, Math.min(tasks.length, visibleCount));
  const visibleTasks = tasks.slice(0, clampedVisible);
  const hiddenCount = tasks.length - visibleTasks.length;

  return (
    <div className="team-tasks__section">
      <div className="team-tasks__section-header">
        <div>
          <span className={`team-tasks__section-dot ${dotClassName}`} />
          <strong>{title}</strong>
        </div>

        <span className="team-tasks__count">{tasks.length}</span>
      </div>

      <div className="team-tasks__list">
        {visibleTasks.map((task) => (
          <TaskRow
            key={`${keyPrefix}-${task.id ?? task.title}`}
            task={task}
            onSelect={onSelectTask}
          />
        ))}
      </div>

      {hiddenCount > 0 && (
        <button
          type="button"
          className="team-tasks__more-btn"
          onClick={onViewAll}
        >
          <span>+{hiddenCount} more</span>
          <ArrowRight size={12} />
        </button>
      )}
    </div>
  );
};

const TeamTasksWidget = ({ data, loading }) => {
  const columnsRef = useRef(null);
  const rawTasks = data?.tasks;
  const rawEmployees = data?.employees;

  const employeeTasks = useMemo(() => {
    const taskList = Array.isArray(rawTasks) ? rawTasks : [];
    const employeeList = Array.isArray(rawEmployees) ? rawEmployees : [];
    return filterEmployeeTeamTasks(taskList, {
      employees: employeeList,
    });
  }, [rawTasks, rawEmployees]);

  const inProgressTasks = useMemo(
    () => getTasksByStatus(employeeTasks, "In Progress"),
    [employeeTasks]
  );
  const todoTasks = useMemo(
    () => getTasksByStatus(employeeTasks, "To Do"),
    [employeeTasks]
  );

  const [visibleCounts, setVisibleCounts] = useState({
    inProgressVisible: 3,
    todoVisible: 3,
  });

  const navigateToAllTasks = useCallback(() => {
    window.location.href = "/tasks";
  }, []);

  const handleSelectTask = useCallback((task) => {
    if (task?.id) {
      window.location.href = `/tasks/${task.id}`;
      return;
    }
    window.location.href = "/tasks";
  }, []);

  useEffect(() => {
    const columnsEl = columnsRef.current;
    if (!columnsEl) {
      return undefined;
    }

    let rafId = null;

    const measureAndFit = () => {
      const el = columnsRef.current;
      if (!el) return;

      const width = el.clientWidth || 0;
      const isSplit = width >= SPLIT_BREAKPOINT_PX;
      const defaultColumnsHeight = isSplit
        ? DEFAULT_SPLIT_COLUMNS_HEIGHT
        : DEFAULT_STACKED_COLUMNS_HEIGHT;

      const widgetEl = el.closest(".team-tasks-widget");
      let availableColumnsHeight = defaultColumnsHeight;

      if (widgetEl) {
        const widgetStyles = window.getComputedStyle(widgetEl);
        const maxH = parseFloat(widgetStyles.maxHeight);
        const currentH = widgetEl.clientHeight || 0;
        const paddingV =
          (parseFloat(widgetStyles.paddingTop) || 16) +
          (parseFloat(widgetStyles.paddingBottom) || 16);

        const headerEl = widgetEl.querySelector(".dashboard-widget__header");
        const headerH = headerEl
          ? headerEl.offsetHeight + (parseFloat(window.getComputedStyle(headerEl).marginBottom) || 11)
          : 35;

        const footerEl = widgetEl.querySelector(".team-tasks__footer-action");
        const footerH = footerEl ? footerEl.offsetHeight + 10 : 28;

        const referenceWidgetHeight = Number.isFinite(maxH) && maxH > 0
          ? Math.max(currentH, maxH)
          : currentH;

        const computedColumnsBudget = referenceWidgetHeight - paddingV - headerH - footerH;
        if (computedColumnsBudget > 0) {
          availableColumnsHeight = Number.isFinite(maxH) && maxH > 0
            ? Math.min(computedColumnsBudget, maxH - paddingV - headerH - footerH)
            : computedColumnsBudget;
        }
      }

      const sectionHeaderEl = el.querySelector(".team-tasks__section-header");
      const headerHeight = sectionHeaderEl
        ? sectionHeaderEl.offsetHeight +
          (parseFloat(window.getComputedStyle(sectionHeaderEl).marginBottom) || 6)
        : DEFAULT_HEADER_HEIGHT;

      const firstRowEl = el.querySelector(".team-tasks__row");
      const rowHeight = firstRowEl?.offsetHeight || DEFAULT_ROW_HEIGHT;

      const moreEl = el.querySelector(".team-tasks__more-btn");
      const moreIndicatorHeight = moreEl
        ? moreEl.offsetHeight +
          (parseFloat(window.getComputedStyle(moreEl).marginTop) || 4)
        : DEFAULT_MORE_HEIGHT;

      const next = computeVisibleTaskCounts({
        inProgressCount: inProgressTasks.length,
        todoCount: todoTasks.length,
        columnsHeight: availableColumnsHeight,
        isSplit,
        headerHeight,
        rowHeight,
        moreIndicatorHeight,
        sectionGap: DEFAULT_SECTION_GAP,
      });

      setVisibleCounts((prev) =>
        prev.inProgressVisible === next.inProgressVisible &&
        prev.todoVisible === next.todoVisible
          ? prev
          : next
      );
    };

    const scheduleMeasure = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      rafId = requestAnimationFrame(measureAndFit);
    };

    scheduleMeasure();

    let observer = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleMeasure);
      observer.observe(columnsEl);
      const widgetEl = columnsEl.closest(".team-tasks-widget");
      if (widgetEl) {
        observer.observe(widgetEl);
      }
    }

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      observer?.disconnect();
    };
  }, [inProgressTasks.length, todoTasks.length]);

  return (
    <DashboardWidget
      title="Team Tasks"
      action="View All"
      onAction={navigateToAllTasks}
      loading={loading}
      className="team-tasks-widget"
    >
      <div className="team-tasks">
        {inProgressTasks.length === 0 && todoTasks.length === 0 ? (
          <div className="team-tasks__empty">
            <CheckCircle2 size={18} />
            <span>No team tasks assigned to you.</span>
          </div>
        ) : (
          <div
            ref={columnsRef}
            className={`team-tasks__columns ${
              inProgressTasks.length > 0 && todoTasks.length > 0
                ? "team-tasks__columns--split"
                : ""
            }`}
          >
            <TaskSection
              title="In Progress"
              dotClassName="team-tasks__section-dot--progress"
              tasks={inProgressTasks}
              visibleCount={visibleCounts.inProgressVisible}
              keyPrefix="progress"
              onSelectTask={handleSelectTask}
              onViewAll={navigateToAllTasks}
            />

            <TaskSection
              title="To Do"
              dotClassName="team-tasks__section-dot--todo"
              tasks={todoTasks}
              visibleCount={visibleCounts.todoVisible}
              keyPrefix="todo"
              onSelectTask={handleSelectTask}
              onViewAll={navigateToAllTasks}
            />
          </div>
        )}

        <button
          type="button"
          className="team-tasks__footer-action"
          onClick={navigateToAllTasks}
        >
          View all tasks
          <ArrowRight size={14} />
        </button>
      </div>
    </DashboardWidget>
  );
};

export default TeamTasksWidget;
