import { NavLink, useLocation } from "react-router-dom";
import "./PayrollWorkflowNav.css";

const WORKFLOW_PAGES = [
  { path: "/account/payroll-settings", label: "Payroll Settings" },
  {
    path: "/account/salary-structures?tab=structures",
    matchPath: "/account/salary-structures",
    matchTab: "structures",
    label: "Salary Structures",
  },
  {
    path: "/account/salary-structures?tab=assignments",
    matchPath: "/account/salary-structures",
    matchTab: "assignments",
    label: "Employee Assignment",
  },
  { path: "/account/process-payroll", label: "Process Payroll" },
  { path: "/account/payroll-history", label: "Payroll History" },
  { path: "/account/payslips", label: "Payslips" },
];

export default function PayrollWorkflowNav() {
  const location = useLocation();
  const currentTab = new URLSearchParams(location.search).get("tab") || "assignments";

  return (
    <nav className="payroll-workflow-nav" aria-label="Payroll workflow">
      {WORKFLOW_PAGES.map((page) => {
        const isCustomActive = page.matchPath
          ? location.pathname === page.matchPath && currentTab === page.matchTab
          : undefined;

        return (
          <NavLink
            key={page.label}
            to={page.path}
            className={({ isActive }) => {
              const active = isCustomActive !== undefined ? isCustomActive : isActive;
              return `payroll-workflow-nav__link${active ? " is-active" : ""}`;
            }}
          >
            {page.label}
          </NavLink>
        );
      })}
    </nav>
  );
}
