import { memo, useMemo } from "react";
import { dashboardWidgets } from "../widgetRegistry";

const getColSpan = (width) => {
  if (!width) {
    return 12;
  }

  return Math.min(Math.max(Number(width), 1), 12);
};

/*
 * Pack only the currently visible widgets into full rows so RBAC-hidden
 * widgets never leave awkward empty columns or trailing gaps.
 */
const packWidgetsForGrid = (widgets) => {
  const desktopRows = [];
  let currentDesktopRow = [];
  let currentDesktopSum = 0;

  widgets.forEach((widget) => {
    const baseSpan = getColSpan(widget.config?.width);
    if (currentDesktopSum + baseSpan > 12 && currentDesktopRow.length > 0) {
      desktopRows.push(currentDesktopRow);
      currentDesktopRow = [];
      currentDesktopSum = 0;
    }
    currentDesktopRow.push({ widget, baseSpan });
    currentDesktopSum += baseSpan;
  });

  if (currentDesktopRow.length > 0) {
    desktopRows.push(currentDesktopRow);
  }

  const desktopSpanByKey = new Map();

  desktopRows.forEach((row) => {
    const rowSum = row.reduce((sum, item) => sum + item.baseSpan, 0);

    if (rowSum === 12) {
      row.forEach((item) => desktopSpanByKey.set(item.widget.key, item.baseSpan));
      return;
    }

    if (row.length === 1) {
      desktopSpanByKey.set(row[0].widget.key, 12);
      return;
    }

    if (row.length === 2) {
      if (row[0].baseSpan === row[1].baseSpan) {
        desktopSpanByKey.set(row[0].widget.key, 6);
        desktopSpanByKey.set(row[1].widget.key, 6);
        return;
      }

      const extra = 12 - rowSum;
      const firstShare = Math.floor(extra / 2);
      desktopSpanByKey.set(row[0].widget.key, row[0].baseSpan + firstShare);
      desktopSpanByKey.set(row[1].widget.key, row[1].baseSpan + (extra - firstShare));
      return;
    }

    const extra = 12 - rowSum;
    const perItem = Math.floor(extra / row.length);
    let remainder = extra % row.length;

    row.forEach((item) => {
      const add = perItem + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      desktopSpanByKey.set(item.widget.key, item.baseSpan + add);
    });
  });

  // Tablet 6-column packing
  const tabletRows = [];
  let currentTabletRow = [];
  let currentTabletSum = 0;

  widgets.forEach((widget) => {
    const baseWidth = getColSpan(widget.config?.width);
    const mdSpan = baseWidth >= 8 ? 6 : 3;

    if (currentTabletSum + mdSpan > 6 && currentTabletRow.length > 0) {
      tabletRows.push(currentTabletRow);
      currentTabletRow = [];
      currentTabletSum = 0;
    }
    currentTabletRow.push({ widget, mdSpan });
    currentTabletSum += mdSpan;
  });

  if (currentTabletRow.length > 0) {
    tabletRows.push(currentTabletRow);
  }

  const tabletSpanByKey = new Map();

  tabletRows.forEach((row) => {
    if (row.length === 1) {
      tabletSpanByKey.set(row[0].widget.key, 6);
      return;
    }
    row.forEach((item) => tabletSpanByKey.set(item.widget.key, item.mdSpan));
  });

  return widgets.map((widget) => ({
    widget,
    span: desktopSpanByKey.get(widget.key) ?? getColSpan(widget.config?.width),
    mdSpan: tabletSpanByKey.get(widget.key) ?? 6,
  }));
};

const WidgetSlot = memo(({
  widget,
  widgetData,
  span,
  mdSpan,
  loading,
  onApplyLeave,
}) => {
  const WidgetComponent = widget.component;

  const widgetProps =
    typeof widget.getProps === "function"
      ? widget.getProps(widgetData, {
          onApplyLeave,
        })
      : {};

  return (
    <div
      className={`dashboard-grid__item dashboard-grid__item--span-${span} dashboard-grid__item--md-span-${mdSpan}`}
      data-widget-key={widget.key}
      style={{
        "--col-span": span,
      }}
    >
      <WidgetComponent
        {...widgetProps}
        config={widget.config}
        loading={loading}
      />
    </div>
  );
});

WidgetSlot.displayName = "WidgetSlot";

const WidgetRenderer = ({
  dashboardData,
  onApplyLeave,
}) => {
  const baseData = dashboardData?.nonAttendanceData || dashboardData;
  const attendanceData = dashboardData?.attendanceWidgetData || dashboardData;

  const packedWidgets = useMemo(() => {
    const visibleWidgets = dashboardWidgets.filter((widget) => {
      if (!widget?.enabled || !widget?.component) {
        return false;
      }

      /*
       * Optional widget-level eligibility.
       *
       * If a widget defines canShow(), render it only
       * when the current user satisfies that condition.
       */
      if (
        typeof widget.canShow === "function" &&
        !widget.canShow(baseData)
      ) {
        return false;
      }

      return true;
    });

    return packWidgetsForGrid(visibleWidgets);
  }, [baseData]);

  return (
    <>
      {packedWidgets.map(({ widget, span, mdSpan }) => (
        <WidgetSlot
          key={widget.key}
          widget={widget}
          widgetData={widget.key === "attendance" ? attendanceData : baseData}
          span={span}
          mdSpan={mdSpan}
          loading={dashboardData.loading}
          onApplyLeave={onApplyLeave}
        />
      ))}
    </>
  );
};

export default WidgetRenderer;
