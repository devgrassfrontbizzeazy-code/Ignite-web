import { useState, useEffect, useRef } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import api from "../../services/api/axios";

const ROUTE_PREFETCH_MAP = {
  "/departments": () => api.get("/department/"),
  "/designations": () => api.get("/designation/"),
  "/roles-permissions": () => api.get("/roles/"),
  "/employees": () => api.get("/employees/"),
  "/holidays": () => api.get("/holidays/"),
  "/attendance": () => api.get("/attendance/today/"),
  "/leaves": () => api.get("/leave-applications/my/"),
  "/work-schedule": () => api.get("/work-schedule/"),
  "/leave-policies": () => api.get("/leave-policies/"),
  "/account/payslips": () => api.get("/account/payslips/"),
  "/my-payslips": () => api.get("/account/my-payroll/"),
};

const prefetchRoute = (path) => {
  const fn = ROUTE_PREFETCH_MAP[path];
  if (fn) fn().catch(() => {});
};
import "../../styles/global.css";
import "./Sidebar.css";
import darkLogo from "../../assets/dark_logo-removebg.png";
import { getCurrentUser } from "../../services/api/authAPI";
import { getEmployees } from "../../services/api/employeeAPI";
import { useTeamsTasks } from "../../context/TeamsTasksContext";
import { canViewWorkManagement, canViewTeams, canViewPayroll } from "../../utils/permissionUtils";

/* ==========================================================================
   Icons
   ========================================================================== */

const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};
const WorkspaceChevronIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 6L8 10L12 6" />
  </svg>
);

const DashboardIcon = () => (
  <svg {...iconProps}>
    <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.5" />
    <rect x="11" y="2.5" width="6.5" height="6.5" rx="1.5" />
    <rect x="2.5" y="11" width="6.5" height="6.5" rx="1.5" />
    <rect x="11" y="11" width="6.5" height="6.5" rx="1.5" />
  </svg>
);

const OrganizationIcon = () => (
  <svg {...iconProps}>
    <path d="M3 17V6.5L10 3l7 3.5V17" />
    <path d="M7 17v-5h6v5" />
    <path d="M3 17h14" />
  </svg>
);

const DepartmentsIcon = () => (
  <svg {...iconProps}>
    <rect x="2.5" y="3" width="15" height="4.5" rx="1.2" />
    <rect x="2.5" y="12.5" width="6.5" height="4.5" rx="1.2" />
    <rect x="11" y="12.5" width="6.5" height="4.5" rx="1.2" />
    <path d="M10 7.5v3M10 10.5H5.75v2M10 10.5h4.25v2" />
  </svg>
);
const AccountIcon = () => (
  <svg {...iconProps}>
    <rect x="2.5" y="4" width="15" height="12" rx="2" />
    <path d="M2.5 8h15" />
    <path d="M6 12h3" />
  </svg>
);

const DesignationsIcon = () => (
  <svg {...iconProps}>
    <path d="M10 2.5 12.2 7l5 .7-3.6 3.4.9 4.9L10 13.6l-4.5 2.4.9-4.9L2.8 7.7l5-.7L10 2.5Z" />
  </svg>
);

const RolesIcon = () => (
  <svg {...iconProps}>
    <path d="M10 2.5 16 5v4.5c0 4-2.6 6.7-6 8-3.4-1.3-6-4-6-8V5l6-2.5Z" />
    <path d="M7.5 10 9.2 11.7 12.7 8.2" />
  </svg>
);

const EmployeesIcon = () => (
  <svg {...iconProps}>
    <circle cx="7" cy="6.5" r="2.8" />
    <path d="M2 17c0-3 2.2-5 5-5s5 2 5 5" />
    <circle cx="14.5" cy="7" r="2.1" />
    <path d="M13 12.2c2.4.2 4 2 4 4.8" />
  </svg>
);

const TeamsIcon = () => (
  <svg {...iconProps}>
    <circle cx="7" cy="7" r="2.5" />
    <circle cx="14.5" cy="8" r="2" />
    <path d="M2.5 16.5c0-3 2-5 4.5-5s4.5 2 4.5 5" />
    <path d="M12 13c2.2.2 3.8 1.4 4.2 3.5" />
  </svg>
);

const WorkManagementIcon = () => (
  <svg {...iconProps}>
    <rect x="2.5" y="5.5" width="15" height="11" rx="2" />
    <path d="M7 5.5V4.2A1.7 1.7 0 0 1 8.7 2.5h2.6A1.7 1.7 0 0 1 13 4.2v1.3" />
    <path d="M2.5 9h15" />
    <path d="M8 11.5h4" />
  </svg>
);

const TasksIcon = () => (
  <svg {...iconProps}>
    <rect x="3" y="3" width="14" height="14" rx="2" />
    <path d="M6.5 7.5h7" />
    <path d="M6.5 10h7" />
    <path d="M6.5 12.5h4.5" />
  </svg>
);

const AttendanceIcon = () => (
  <svg {...iconProps}>
    <circle cx="10" cy="10.5" r="7" />
    <path d="M10 6.8v3.9l2.6 1.6" />
    <path d="M7.2 2.7h5.6" />
  </svg>
);

const LeavesIcon = () => (
  <svg {...iconProps}>
    <path d="M4 10c0-4.5 2.6-7 6-7-1 3 0 5 2.5 6.2C11.5 12 9.5 15.5 5 17c-1.2-1.8-1-4.6-1-7Z" />
    <path d="M5 17c1-3 2.8-5 5.5-6.2" />
  </svg>
);

const HolidaysIcon = () => (
  <svg {...iconProps}>
    <rect x="2.5" y="4" width="15" height="12.5" rx="1.5" />
    <path d="M2.5 8h15" />
    <path d="M6.2 2.5v3M13.8 2.5v3" />
    <path d="M6.5 12h2.2M11.3 12h2.2M6.5 14.3h2.2" />
  </svg>
);

const SettingsIcon = () => (
  <svg {...iconProps}>
    <circle cx="10" cy="10" r="2.6" />
    <path d="M10 3v2M10 15v2M17 10h-2M5 10H3M14.8 5.2l-1.4 1.4M6.6 13.4l-1.4 1.4M14.8 14.8l-1.4-1.4M6.6 6.6 5.2 5.2" />
  </svg>
);

/* --------------------------------------------------------------------------
   Field Sales Icons
   -------------------------------------------------------------------------- */

const BriefcaseBusinessIcon = () => (
  <svg {...iconProps}>
    <rect x="2.5" y="5.5" width="15" height="11" rx="2" />
    <path d="M7 5.5V4.2A1.7 1.7 0 0 1 8.7 2.5h2.6A1.7 1.7 0 0 1 13 4.2v1.3" />
    <path d="M2.5 9h15" />
    <path d="M8 11.5h4" />
  </svg>
);

const LeadsIcon = () => (
  <svg {...iconProps}>
    <circle cx="7" cy="7" r="2.5" />
    <path d="M2.8 16c0-2.8 1.8-4.7 4.2-4.7s4.2 1.9 4.2 4.7" />
    <path d="M13 5.5h4" />
    <path d="M15 3.5v4" />
  </svg>
);

const VisitsIcon = () => (
  <svg {...iconProps}>
    <path d="M10 17s5-4.2 5-8.2a5 5 0 1 0-10 0C5 12.8 10 17 10 17Z" />
    <circle cx="10" cy="8.5" r="1.7" />
  </svg>
);

const CustomersIcon = () => (
  <svg {...iconProps}>
    <circle cx="7" cy="7" r="2.5" />
    <circle cx="14" cy="8" r="2" />
    <path d="M2.5 16.5c0-3 2-5 4.5-5s4.5 2 4.5 5" />
    <path d="M12.5 12.5c2.2.3 3.7 1.7 4 4" />
  </svg>
);

const FieldSalesDashboardIcon = () => (
  <svg {...iconProps}>
    <rect x="2.5" y="3" width="15" height="14" rx="2" />
    <path d="M6 13v-3" />
    <path d="M10 13V7" />
    <path d="M14 13v-5" />
  </svg>
);

const ChevronIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M10 3.5L5.5 8L10 12.5" />
  </svg>
);

const ProfileIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="10" cy="6.5" r="3" />
    <path d="M4 17c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5" />
  </svg>
);

const LogoutIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M8 3H4.5A1.5 1.5 0 0 0 3 4.5v11A1.5 1.5 0 0 0 4.5 17H8" />
    <path d="M12 6.5 15.5 10 12 13.5" />
    <path d="M7 10h8.5" />
  </svg>
);

const MoreIcon = () => (
  <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor">
    <circle cx="4" cy="10" r="1.2" />
    <circle cx="10" cy="10" r="1.2" />
    <circle cx="16" cy="10" r="1.2" />
  </svg>
);

/* ==========================================================================
   HRMS Navigation Items
   ========================================================================== */

const NAV_ITEMS = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: DashboardIcon,
    isPublic: true,
  },
  {
    label: "Organization Overview",
    path: "/organization-overview",
    icon: OrganizationIcon,
    permission: "view_companydetails",
  },
  {
    label: "Departments",
    path: "/departments",
    icon: DepartmentsIcon,
    permission: "view_department",
  },
  {
    label: "Designations",
    path: "/designations",
    icon: DesignationsIcon,
    permission: "view_designation",
  },
  {
    label: "Roles & Permissions",
    path: "/roles-permissions",
    icon: RolesIcon,
    permission: "view_role",
  },
  {
    label: "Employees",
    path: "/employees",
    icon: EmployeesIcon,
    permission: "employees.view",
  },
  {
    id: "work-management",
    label: "Work Management",
    path: "/work-management",
    icon: WorkManagementIcon,
    children: [
      {
        label: "Teams",
        path: "/teams",
        icon: TeamsIcon,
      },
      {
        label: "Tasks",
        path: "/tasks",
        icon: TasksIcon,
      },
    ],
  },
  {
    label: "Attendance",
    path: "/attendance",
    icon: AttendanceIcon,
    isEmployeeDefault: true,
    permission: "view_attendance",
  },
  {
    label: "Leaves",
    path: "/leaves",
    icon: LeavesIcon,
    isEmployeeDefault: true,
    permission: "view_leave",
  },
  {
    label: "Holidays",
    path: "/holidays",
    icon: HolidaysIcon,
    isEmployeeDefault: true,
    permission: "view_holiday",
  },
  
{
  label: "My Payslips",
  path: "/my-payslips",
  icon: AccountIcon,
  isEmployeeDefault: true,
},

  {
    label: "Account",
    path: "/account/payslips",
    icon: AccountIcon,
    permission: "view_payroll",
  },
  {
    label: "Settings",
    path: "/settings",
    icon: SettingsIcon,
    adminOnly: true,
  },
];

/* ==========================================================================
   Field Sales Navigation
   ========================================================================== */

const FIELD_SALES_NAV_ITEMS = [
  {
    label: "Dashboard",
    path: "/field-sales",
    icon: FieldSalesDashboardIcon,
    isPublic: true,
  },
  {
    label: "Employees",
    path: "/field-sales/employees",
    icon: EmployeesIcon,
    managerOnly: true,
  },
  {
    label: "Leads",
    path: "/field-sales/leads",
    icon: LeadsIcon,
    permission: "field_sales.leads_view",
  },
  {
    label: "Visits",
    path: "/field-sales/visits",
    icon: VisitsIcon,
    permission: "field_sales.visits_view",
  },
  {
    label: "Tasks",
    path: "/tasks",
    icon: TasksIcon,
    isPublic: true,
  },
  {
    label: "Attendance",
    path: "/attendance",
    icon: AttendanceIcon,
    isEmployeeDefault: true,
    permission: "view_attendance",
  },
  {
    label: "Leaves",
    path: "/leaves",
    icon: LeavesIcon,
    isEmployeeDefault: true,
    isPublic: true,
  },
  {
    label: "Holidays",
    path: "/holidays",
    icon: HolidaysIcon,
    isEmployeeDefault: true,
    isPublic: true,
  },
];
function getInitials(name) {
  if (!name) return "";

  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/* ==========================================================================
   Sidebar Component
   ========================================================================== */

export default function Sidebar({
  userName = "Guest User",
  userRole = "Member",
  defaultCollapsed,
  collapsed: controlledCollapsed,
  onToggle: controlledOnToggle,
  onClose: controlledOnClose,
}) {
  const navigate = useNavigate();

  const { workManagementAccess } = useTeamsTasks();

  const isSmallScreen = () => {
    if (typeof window === "undefined") return false;
    return window.innerWidth <= 1024;
  };

  const isControlled = typeof controlledCollapsed === "boolean";

  const [internalCollapsed, setInternalCollapsed] = useState(() => {
    if (typeof defaultCollapsed === "boolean") return defaultCollapsed;
    return isSmallScreen();
  });

  const collapsed = isControlled ? controlledCollapsed : internalCollapsed;

  const handleToggle = () => {
    if (isControlled && controlledOnToggle) {
      controlledOnToggle();
    } else {
      setInternalCollapsed((prev) => !prev);
    }
    setProfileOpen(false);
    setWorkspaceOpen(false);
  };

  const handleClose = () => {
    if (isControlled && controlledOnClose) {
      controlledOnClose();
    } else if (isControlled && controlledOnToggle && !collapsed) {
      controlledOnToggle();
    } else {
      setInternalCollapsed(true);
    }
    setProfileOpen(false);
    setWorkspaceOpen(false);
  };

  const handleNavClick = () => {
    if (isSmallScreen()) {
      handleClose();
    }
  };

  const [profileOpen, setProfileOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [employeeName, setEmployeeName] = useState("");
  const [profilePhoto, setProfilePhoto] = useState(() => {
    try {
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      return u.profile_photo_url || u.photo_url || u.profilePhotoUrl || u.photoUrl || null;
    } catch {
      return null;
    }
  });

  const [activeSystem, setActiveSystem] = useState(() => {
    return localStorage.getItem("ignite_active_system") || "hrms";
  });

  const [companyLogo, setCompanyLogo] = useState(() => {
    try {
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      return u.company_logo || u.company_logo_url || u.companyLogo || null;
    } catch {
      return null;
    }
  });

  const [fieldSalesEnabled, setFieldSalesEnabled] = useState(() => {
    return localStorage.getItem("ignite_field_sales_enabled") === "true";
  });

  const profileCloseTimeout = useRef(null);

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  });

  /* ------------------------------------------------------------------------
     Sync authenticated user
     ------------------------------------------------------------------------ */

  useEffect(() => {
    const syncUser = async () => {
      try {
        const local = JSON.parse(localStorage.getItem("user") || "{}");

        setUser(local);

        const res = await getCurrentUser();

        if (!res?.user) return;

        const merged = {
          ...local,
          ...res.user,
        };

        setUser(merged);
        localStorage.setItem("user", JSON.stringify(merged));

        const rRole = String(merged.role || userRole || "").toUpperCase();
        const isAdm = rRole === "OWNER" || rRole === "ADMIN" || rRole === "ADMINISTRATOR" || merged.is_superuser === true;
        const isFS = merged.is_field_sales === true || merged.department === "Field Sales" || rRole === "FIELD SALES MANAGER" || rRole === "SALES PERSON" || (Array.isArray(merged.permissions) && merged.permissions.some((p) => String(p).startsWith("field_sales.")));
        if (!isAdm && !isFS) {
          setActiveSystem("hrms");
          localStorage.setItem("ignite_active_system", "hrms");
        }

        const userPhoto = merged.profile_photo_url || merged.photo_url || merged.profilePhotoUrl || merged.photoUrl;
        if (userPhoto) {
          setProfilePhoto(userPhoto);
        }

        const logoUrl = merged.company_logo || merged.company_logo_url || merged.companyLogo;
        if (logoUrl) {
          setCompanyLogo(logoUrl);
        } else {
          try {
            const compRes = await import("../../services/api/companyAPI").then(m => m.getCompany());
            const fetchedLogo = compRes?.data?.logo_url || compRes?.logo_url;
            if (fetchedLogo) {
              setCompanyLogo(fetchedLogo);
            }
          } catch {
            // Ignore company get error
          }
        }

        const existingName =
          merged.fullName ||
          merged.full_name ||
          merged.name ||
          [merged.first_name, merged.last_name].filter(Boolean).join(" ");
        if (existingName) {
          setEmployeeName(existingName);
        }

        if (merged.email && (!existingName || !userPhoto)) {
          try {
            const employeesResponse = await getEmployees();

            const employees =
              employeesResponse?.data ||
              employeesResponse?.results ||
              employeesResponse ||
              [];

            const employeeList = Array.isArray(employees)
              ? employees
              : [];

            let matchedEmployee = employeeList.find(
              (employee) =>
                String(employee?.email || "").toLowerCase() ===
                String(merged.email || "").toLowerCase(),
            );

            if (!matchedEmployee && (merged.is_field_sales || merged.department === "Field Sales")) {
              try {
                const { getFieldSalesEmployees } = await import("../../services/api/fieldSalesAPI");
                const fsRes = await getFieldSalesEmployees();
                const fsList = Array.isArray(fsRes) ? fsRes : (Array.isArray(fsRes?.data) ? fsRes.data : []);
                matchedEmployee = fsList.find(
                  (item) => String(item?.email || "").toLowerCase() === String(merged.email || "").toLowerCase()
                );
              } catch (fsErr) {
                console.warn("Field Sales employee lookup in sidebar failed:", fsErr);
              }
            }

            if (matchedEmployee) {
              const name =
                matchedEmployee.fullName ||
                matchedEmployee.full_name ||
                [
                  matchedEmployee.firstName || matchedEmployee.first_name,
                  matchedEmployee.middleName || matchedEmployee.middle_name,
                  matchedEmployee.lastName || matchedEmployee.last_name,
                ]
                  .filter(Boolean)
                  .join(" ")
                  .trim();

              if (name) {
                setEmployeeName(name);
              }

              const empPhoto =
                matchedEmployee.profile_photo_url ||
                matchedEmployee.profilePhotoUrl ||
                matchedEmployee.photo_url ||
                matchedEmployee.photoUrl;

              if (empPhoto) {
                setProfilePhoto(empPhoto);
              }
            }
          } catch (employeeError) {
            console.error(
              "Failed to load employee name:",
              employeeError,
            );
          }
        }
      } catch {
        // Keep localStorage user as fallback.
      }
    };

    syncUser();

    window.addEventListener("ignite:user-updated", syncUser);
    window.addEventListener("storage", syncUser);

    return () => {
      window.removeEventListener("ignite:user-updated", syncUser);
      window.removeEventListener("storage", syncUser);
    };
  }, []);

  /* ------------------------------------------------------------------------
     Sync Field Sales activation
     ------------------------------------------------------------------------ */

  useEffect(() => {
    const handleFieldSalesUpdate = (event) => {
      const enabled =
        event?.detail?.enabled ??
        localStorage.getItem("ignite_field_sales_enabled") === "true";

      setFieldSalesEnabled(enabled);

      if (!enabled) {
        setActiveSystem("hrms");
        setWorkspaceOpen(false);
        localStorage.setItem("ignite_active_system", "hrms");
      }
    };

    window.addEventListener(
      "ignite:field-sales-updated",
      handleFieldSalesUpdate,
    );

    window.addEventListener("storage", handleFieldSalesUpdate);

    return () => {
      window.removeEventListener(
        "ignite:field-sales-updated",
        handleFieldSalesUpdate,
      );

      window.removeEventListener("storage", handleFieldSalesUpdate);
    };
  }, []);

  /* ------------------------------------------------------------------------
     Validate persisted workspace
     ------------------------------------------------------------------------ */

  useEffect(() => {
    if (!fieldSalesEnabled && activeSystem === "field-sales") {
      setActiveSystem("hrms");
      localStorage.setItem("ignite_active_system", "hrms");
    }
  }, [fieldSalesEnabled, activeSystem]);

  /* ------------------------------------------------------------------------
     Profile menu
     ------------------------------------------------------------------------ */

  const openProfileMenu = () => {
    if (profileCloseTimeout.current) {
      clearTimeout(profileCloseTimeout.current);
      profileCloseTimeout.current = null;
    }

    setProfileOpen(true);
  };

  const closeProfileMenu = () => {
    if (profileCloseTimeout.current) {
      clearTimeout(profileCloseTimeout.current);
    }

    profileCloseTimeout.current = setTimeout(() => {
      setProfileOpen(false);
    }, 350);
  };

  useEffect(() => {
    return () => {
      if (profileCloseTimeout.current) {
        clearTimeout(profileCloseTimeout.current);
      }
    };
  }, []);

  /* ------------------------------------------------------------------------
     Display information
     ------------------------------------------------------------------------ */

  const isEmail = (value) =>
    typeof value === "string" && value.includes("@");

  const authName =
    (user.name && !isEmail(user.name) && user.name) ||
    (user.full_name && !isEmail(user.full_name) && user.full_name) ||
    "";

  const displayName =
    employeeName ||
    authName ||
    (userName && !isEmail(userName) ? userName : "") ||
    "Guest User";

  const displayRole = user.role || userRole || "Member";

  const initials = getInitials(displayName);

  const rawRole = String(user.role || userRole || "").toUpperCase();

  const userPermissions = Array.isArray(user.permissions)
    ? user.permissions
    : [];

  const isAdminOrOwner =
    rawRole === "OWNER" ||
    rawRole === "ADMIN" ||
    rawRole === "ADMINISTRATOR" ||
    rawRole === "FULL ACCESS" ||
    rawRole === "FULL_ACCESS" ||
    rawRole === "SUPERADMIN" ||
    userPermissions.includes("*") ||
    user.is_superuser === true;

  const isFieldSalesUser =
    user?.is_field_sales === true ||
    user?.department === "Field Sales" ||
    rawRole === "SALES PERSON" ||
    rawRole === "FIELD SALES MANAGER" ||
    userPermissions.some((p) => String(p).startsWith("field_sales."));

  const isManager =
    isAdminOrOwner ||
    rawRole === "FIELD SALES MANAGER" ||
    (isFieldSalesUser && (user?.is_manager === true || rawRole === "MANAGER")) ||
    userPermissions.includes("field_sales.employees_manage") ||
    userPermissions.includes("field_sales.manage");

  const effectiveFieldSalesEnabled = fieldSalesEnabled || isFieldSalesUser;

  /* ------------------------------------------------------------------------
     Work Management access
     ------------------------------------------------------------------------ */

  const canSeeTeams =
    isAdminOrOwner ||
    userPermissions.includes("*") ||
    userPermissions.includes("view_team") ||
    userPermissions.includes("teams.view") ||
    userPermissions.includes("teams.view_team") ||
    canViewTeams(user) ||
    workManagementAccess?.canViewTeams === true;

  const hasWorkManagementAccess =
    isAdminOrOwner ||
    userPermissions.includes("*") ||
    canViewWorkManagement(user) ||
    userPermissions.includes("view_task") ||
    userPermissions.includes("tasks.view") ||
    workManagementAccess?.hasAccess === true ||
    true; // Universal access to Tasks for all employees

  /* ------------------------------------------------------------------------
     HRMS RBAC
     ------------------------------------------------------------------------ */

  const filteredNavItems = NAV_ITEMS.map((item) => {
    if (item.id === "work-management") {
      if (!canSeeTeams) {
        return {
          label: "Tasks",
          path: "/tasks",
          icon: TasksIcon,
          isPublic: true,
        };
      }
      return {
        ...item,
        children: [
          { label: "Teams", path: "/teams", icon: TeamsIcon },
          { label: "Tasks", path: "/tasks", icon: TasksIcon },
        ],
      };
    }
    return item;
  }).filter((item) => {
    if (item.id === "work-management" || item.path === "/tasks") {
      return true;
    }

    if (isAdminOrOwner || userPermissions.includes("*")) {
      return true;
    }

    if (item.adminOnly) {
      return false;
    }

    if (item.isPublic || item.isEmployeeDefault) {
      return true;
    }

    if (item.permission) {
      const p = item.permission;

      return (
        userPermissions.includes(p) ||
        userPermissions.includes(`auth.${p}`) ||
        userPermissions.includes(`department.${p}`) ||
        userPermissions.includes(`designation.${p}`) ||
        userPermissions.includes(`attendance.${p}`) ||
        userPermissions.includes(`leave.${p}`) ||
        userPermissions.includes(
          `${item.label?.toLowerCase() || ""}.view`,
        ) ||
        userPermissions.includes(
          `${item.label?.toLowerCase() || ""}.view_all`,
        ) ||
        userPermissions.includes(
          `${item.label?.toLowerCase() || ""}.view_department`,
        ) ||
        userPermissions.includes(
          `${item.label?.toLowerCase() || ""}.view_team`,
        ) ||
        (p === "view_user" &&
          (userPermissions.includes("employees.view") ||
            userPermissions.includes("employees.view_all") ||
            userPermissions.includes("employees.view_department") ||
            userPermissions.includes("employees.view_team"))) ||
        (p === "view_attendance" &&
          (userPermissions.includes("view_attendance") ||
            userPermissions.includes("attendance.view") ||
            userPermissions.includes("attendance.view_all") ||
            userPermissions.includes("attendance.view_department") ||
            userPermissions.includes("attendance.view_team") ||
            userPermissions.includes("view_employee_attendance") ||
            userPermissions.includes("attendance.view_employees") ||
            userPermissions.includes("hrms.attendance.view") ||
            userPermissions.includes("hrms.attendance.view_all") ||
            userPermissions.includes("hrms.attendance.view_department") ||
            userPermissions.includes("hrms.attendance.view_team"))) ||
        (p === "view_role" &&
          (userPermissions.includes("roles.view") ||
            userPermissions.includes("roles.view_all") ||
            userPermissions.includes("roles_permissions.view") ||
            userPermissions.includes("roles_permissions.view_all"))) ||
        (p === "view_companydetails" &&
          (userPermissions.includes("view_companydetails") ||
            userPermissions.includes("organization.view") ||
            userPermissions.includes("organization_setup.view"))) ||
        (p === "view_payroll" && canViewPayroll(user))
      );
    }

    return false;
  });

  /* ------------------------------------------------------------------------
     Workspace navigation
     ------------------------------------------------------------------------ */

  const filteredFieldSalesNavItems = FIELD_SALES_NAV_ITEMS.filter((item) => {
    if (
      isAdminOrOwner ||
      userPermissions.includes("*") ||
      userPermissions.includes("field_sales.manage")
    ) {
      return true;
    }

    if (item.managerOnly) {
      return (
        isManager ||
        userPermissions.includes("field_sales.employees_manage")
      );
    }

    if (item.isPublic) {
      return true;
    }

    if (item.permission) {
      const p = item.permission;
      if (p === "field_sales.leads_view") {
        return (
          userPermissions.includes("field_sales.leads_view") ||
          userPermissions.includes("field_sales.leads_manage") ||
          userPermissions.includes("field_sales.view") ||
          isFieldSalesUser
        );
      }
      if (p === "field_sales.visits_view") {
        return (
          userPermissions.includes("field_sales.visits_view") ||
          userPermissions.includes("field_sales.visits_manage") ||
          userPermissions.includes("field_sales.today_visits") ||
          userPermissions.includes("field_sales.view") ||
          isFieldSalesUser
        );
      }
      if (p === "view_attendance") {
        return (
          userPermissions.includes("view_attendance") ||
          userPermissions.includes("attendance.view") ||
          userPermissions.includes("attendance.view_all") ||
          userPermissions.includes("attendance.view_department") ||
          userPermissions.includes("attendance.view_team") ||
          userPermissions.includes("view_employee_attendance") ||
          userPermissions.includes("attendance.view_employees") ||
          userPermissions.includes("hrms.attendance.view") ||
          userPermissions.includes("hrms.attendance.view_all") ||
          userPermissions.includes("hrms.attendance.view_department") ||
          userPermissions.includes("hrms.attendance.view_team")
        );
      }
      return (
        userPermissions.includes(p) ||
        userPermissions.includes(`auth.${p}`) ||
        userPermissions.includes(`attendance.${p}`) ||
        userPermissions.includes(`leave.${p}`) ||
        userPermissions.includes("holidays.view")
      );
    }

    return false;
  });

  const isFieldSalesMode =
    isAdminOrOwner ? activeSystem === "field-sales" : isFieldSalesUser;

  const visibleNavItems = isFieldSalesMode
    ? filteredFieldSalesNavItems
    : filteredNavItems;

  /* ------------------------------------------------------------------------
     Workspace
     ------------------------------------------------------------------------ */

  const currentWorkspace =
    activeSystem === "field-sales"
      ? {
        name: "Field Sales",
        icon: BriefcaseBusinessIcon,
      }
      : {
        name: "HRMS",
        icon: OrganizationIcon,
      };

  const CurrentWorkspaceIcon = currentWorkspace.icon;

  const handleSystemChange = (system) => {
    if (system === "field-sales" && !fieldSalesEnabled) {
      return;
    }

    setActiveSystem(system);
    setWorkspaceOpen(false);

    localStorage.setItem("ignite_active_system", system);

    navigate(
      system === "field-sales"
        ? "/field-sales"
        : "/dashboard",
    );
  };

  const handleWorkspaceToggle = () => {
    if (!fieldSalesEnabled) return;

    setWorkspaceOpen((prev) => !prev);
    setProfileOpen(false);
  };

  /* ------------------------------------------------------------------------
     Profile actions
     ------------------------------------------------------------------------ */

  const handleViewProfile = () => {
    setProfileOpen(false);
    if (isSmallScreen()) {
      handleClose();
    }
    navigate("/profile");
  };

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("access_token");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");
    localStorage.removeItem("ignite_active_system");

    window.dispatchEvent(
      new CustomEvent("ignite:user-updated", {
        detail: { user: null, token: null },
      })
    );

    setProfileOpen(false);

    navigate("/login");
  };

  /* ------------------------------------------------------------------------
     Render
     ------------------------------------------------------------------------ */

  return (
    <aside
      className={`sidebar${collapsed ? " sidebar--collapsed" : ""}`}
      aria-label="Primary navigation"
    >
      {/* Header */}

      <div className="sidebar__header">
        <div className="sidebar__brand">
          <img
            src={darkLogo}
            alt="Ignite"
            className="sidebar__logo"

          />
        </div>

        <button
          type="button"
          className="sidebar__toggle"
          onClick={handleToggle}
          aria-label={
            collapsed
              ? "Expand sidebar"
              : "Collapse sidebar"
          }
          aria-expanded={!collapsed}
        >
          <span className="sidebar__toggle-icon">
            <ChevronIcon />
          </span>
        </button>
      </div>

      {/* Navigation */}

      <nav className="sidebar__nav">

        {/* Workspace Switcher */}

        {isAdminOrOwner && (
          <div className="sidebar__workspace-switcher">
            <div className="sidebar__workspace-dropdown">

              {/* Current workspace */}

              <button
                type="button"
                className="sidebar__workspace-current"
                onClick={handleWorkspaceToggle}
                aria-expanded={workspaceOpen}
                title={currentWorkspace.name}
              >
                <span className="sidebar__workspace-current-icon">
                  <CurrentWorkspaceIcon />
                </span>

                <span className="sidebar__workspace-current-name">
                  {currentWorkspace.name}
                </span>

                {fieldSalesEnabled && (
                  <span
                    className={`sidebar__workspace-chevron ${workspaceOpen ? "is-open" : ""
                      }`}
                  >
                    <WorkspaceChevronIcon />
                  </span>
                )}
              </button>

              {/* Other workspace */}

              {workspaceOpen && fieldSalesEnabled && (
                <div className="sidebar__workspace-options">

                  {activeSystem === "hrms" ? (
                    <button
                      type="button"
                      className="sidebar__workspace-option"
                      onClick={() =>
                        handleSystemChange("field-sales")
                      }
                    >
                      <span className="sidebar__workspace-icon">
                        <BriefcaseBusinessIcon />
                      </span>

                      <span className="sidebar__workspace-name">
                        Field Sales
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="sidebar__workspace-option"
                      onClick={() =>
                        handleSystemChange("hrms")
                      }
                    >
                      <span className="sidebar__workspace-icon">
                        <OrganizationIcon />
                      </span>

                      <span className="sidebar__workspace-name">
                        HRMS
                      </span>
                    </button>
                  )}

                </div>
              )}
            </div>
          </div>
        )}

        {/* Navigation Items */}

        {visibleNavItems.map(
          ({ label, path, icon: Icon, children }) => {
            const isGroup =
              Array.isArray(children) &&
              children.length > 0;

            if (isGroup) {
              return (
                <div
                  key={path}
                  className="sidebar__nav-group"
                >
                  <NavLink
                    to={path}
                    end
                    onMouseEnter={() => prefetchRoute(path)}
                    onClick={handleNavClick}
                    className={({ isActive }) =>
                      `sidebar__nav-item${isActive ? " is-active" : ""
                      }`
                    }
                    title={collapsed ? label : undefined}
                  >
                    <span className="sidebar__nav-icon">
                      <Icon />
                    </span>

                    <span className="sidebar__nav-label">
                      {label}
                    </span>
                  </NavLink>

                  {!collapsed && (
                    <div className="sidebar__nav-children">
                      {children.map(
                        ({
                          label: childLabel,
                          path: childPath,
                          icon: ChildIcon,
                        }) => (
                          <NavLink
                            key={childPath}
                            to={childPath}
                            onMouseEnter={() => prefetchRoute(childPath)}
                            onClick={handleNavClick}
                            className={({ isActive }) =>
                              `sidebar__nav-item sidebar__nav-item--child${isActive
                                ? " is-active"
                                : ""
                              }`
                            }
                          >
                            <span className="sidebar__nav-icon">
                              <ChildIcon />
                            </span>

                            <span className="sidebar__nav-label">
                              {childLabel}
                            </span>
                          </NavLink>
                        ),
                      )}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <NavLink
                key={path}
                to={path}
                end
                onClick={handleNavClick}
                className={({ isActive }) =>
                  `sidebar__nav-item${isActive ? " is-active" : ""
                  }`
                }
                title={collapsed ? label : undefined}
              >
                <span className="sidebar__nav-icon">
                  <Icon />
                </span>

                <span className="sidebar__nav-label">
                  {label}
                </span>
              </NavLink>
            );
          },
        )}
      </nav>

      {/* Profile Footer */}

      <div
        className="sidebar__footer"
        onMouseEnter={openProfileMenu}
        onMouseLeave={closeProfileMenu}
      >
        <div className="sidebar__profile-wrapper">

          {profileOpen && (
            <div className="sidebar__profile-menu">
              <button
                type="button"
                className="sidebar__profile-menu-item"
                onClick={handleViewProfile}
              >
                <ProfileIcon />
                <span>View Profile</span>
              </button>

              <button
                type="button"
                className="sidebar__profile-menu-item sidebar__profile-menu-item--logout"
                onClick={handleLogout}
              >
                <LogoutIcon />
                <span>Logout</span>
              </button>
            </div>
          )}

          <button
            type="button"
            className={`sidebar__profile${profileOpen ? " is-open" : ""
              }`}
            onClick={() => setProfileOpen((prev) => !prev)}
            aria-expanded={profileOpen}
            aria-label="Open profile menu"
          >
            <span className="sidebar__profile-avatar">
              {profilePhoto ? (
                <img
                  src={profilePhoto}
                  alt={displayName}
                  className="sidebar__profile-avatar-img"
                />
              ) : (
                initials || "GU"
              )}
            </span>

            <span className="sidebar__profile-info">
              <span className="sidebar__profile-name">
                {displayName}
              </span>

              <span className="sidebar__profile-role">
                {displayRole}
              </span>
            </span>

            <span className="sidebar__profile-more">
              <MoreIcon />
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
}