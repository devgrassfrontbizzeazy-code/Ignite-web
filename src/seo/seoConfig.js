const DEFAULT_SITE_URL = "https://ignite.com";

export function getSiteUrl() {
  const nodeEnvUrl =
    typeof globalThis !== "undefined" &&
    globalThis.process &&
    globalThis.process.env
      ? globalThis.process.env.VITE_SITE_URL
      : "";
  const envUrl =
    (typeof import.meta !== "undefined" && import.meta.env?.VITE_SITE_URL) ||
    nodeEnvUrl ||
    DEFAULT_SITE_URL;

  return String(envUrl).replace(/\/+$/, "");
}

export const BRAND_INFO = {
  name: "IGNITE",
  legalName: "IGNITE Technologies Pvt. Ltd.",
  tagline: "One Platform. Connected Operations.",
  email: "hello@ignite.com",
  contactEmail: "info@ignite.com",
  supportEmail: "support@ignite.com",
  phone: "+91 98765 43210",
  address: {
    streetAddress: "Koramangala",
    addressLocality: "Bengaluru",
    addressRegion: "Karnataka",
    postalCode: "560034",
    addressCountry: "IN",
  },
  sameAs: [
    "https://www.linkedin.com",
    "https://twitter.com",
    "https://www.facebook.com",
    "https://www.youtube.com",
  ],
};

export const HOME_FAQS = [
  {
    question: "What is IGNITE?",
    answer:
      "IGNITE is a unified cloud-based HRMS, workforce management, and field sales management system developed by IGNITE Technologies. It brings employee management, attendance, leave policies, payroll processing, task and team management, and field sales visit tracking into one connected platform.",
  },
  {
    question: "What modules are included in the IGNITE HRMS system?",
    answer:
      "IGNITE HRMS includes employee directory and onboarding, daily attendance tracking, configurable leave policies and approvals, holiday calendars, work schedules, department and designation management, role-based access control (RBAC), salary structures, payroll processing, and employee self-service payslips.",
  },
  {
    question: "How does IGNITE support field sales management?",
    answer:
      "IGNITE Field Sales gives on-ground sales representatives and managers a dedicated workflow to plan daily schedules, manage leads, log customer visits, track live location and sales activity, mark field attendance, and monitor team sales performance in real time.",
  },
  {
    question: "Can IGNITE replace separate HR, payroll, and team management systems?",
    answer:
      "Yes. IGNITE is built as an all-in-one business operations management platform. Instead of juggling disconnected spreadsheets and standalone tools for HR, payroll, task tracking, and field sales, businesses manage their entire workforce and operational workflows from a single centralized system.",
  },
  {
    question: "How do companies get started with IGNITE?",
    answer:
      "Getting started with IGNITE takes four steps: select the solutions your business needs (HRMS, Field Sales, or both), configure your company details and policies, onboard employees with role-based permissions, and run daily operations with real-time visibility across web and mobile.",
  },
  {
    question: "Does IGNITE provide role-based access control and data security?",
    answer:
      "Yes. IGNITE enforces granular role-based access control (RBAC) across organization overview, HR, payroll, teams, and field sales modules so owners, HR managers, team leads, field managers, and employees only access the data and actions assigned to their role.",
  },
];

export const HRMS_FAQS = [
  {
    question: "What does IGNITE HRMS automate?",
    answer:
      "IGNITE HRMS automates employee lifecycle records, shift and work schedules, attendance logs, leave applications and balances, holiday calendars, salary structure calculations, monthly payroll runs, and digital payslip generation.",
  },
  {
    question: "Does IGNITE HRMS support custom leave policies and roles?",
    answer:
      "Yes. Administrators can configure custom leave policies, annual entitlements, approval workflows, departments, designations, and granular role permissions tailored to their organization structure.",
  },
  {
    question: "Do employees get self-service access in IGNITE HRMS?",
    answer:
      "Yes. Employees can sign in to view their profile, mark attendance, apply for leave, check upcoming company holidays, manage assigned tasks, and download their monthly payslips anytime.",
  },
];

export const FIELD_SALES_FAQS = [
  {
    question: "How does IGNITE Field Sales improve field team productivity?",
    answer:
      "IGNITE Field Sales organizes each representative's day into a clear 3-step flow: plan daily tasks and prioritized visits, log customer visits with notes and follow-ups, and monitor leads and conversion progress from a central dashboard.",
  },
  {
    question: "Does IGNITE Field Sales include location and attendance tracking?",
    answer:
      "Yes. Field sales teams can record field attendance and route activity while sales managers monitor visit logs, lead status, and regional performance in real time.",
  },
  {
    question: "Is IGNITE Field Sales connected to IGNITE HRMS?",
    answer:
      "Yes. Both modules share the same IGNITE platform, meaning employee profiles, roles, attendance, and organization structure stay synchronized without duplicate data entry.",
  },
];

export const WORKFORCE_FAQS = [
  {
    question: "What is included in IGNITE Workforce & Operations Management?",
    answer:
      "IGNITE Workforce Management unifies team creation, task assignment and status tracking, work schedules, department hierarchies, organization overview analytics, and cross-team workflow approvals.",
  },
  {
    question: "How does IGNITE help managers gain operational visibility?",
    answer:
      "Managers get real-time dashboards covering workforce attendance, leave requests, team task progress, payroll readiness, and field sales activity in one place, eliminating manual status chasing.",
  },
];

export function buildOrganizationSchema(siteUrl = getSiteUrl()) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: BRAND_INFO.name,
    legalName: BRAND_INFO.legalName,
    url: siteUrl,
    logo: {
      "@type": "ImageObject",
      url: `${siteUrl}/favicon.svg`,
    },
    image: `${siteUrl}/og-image.png`,
    description:
      "IGNITE is a connected HRMS, workforce management, and field sales management platform built to unify people, payroll, tasks, and field operations.",
    email: BRAND_INFO.email,
    telephone: BRAND_INFO.phone,
    address: {
      "@type": "PostalAddress",
      ...BRAND_INFO.address,
    },
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: BRAND_INFO.phone,
        email: BRAND_INFO.contactEmail,
        contactType: "sales",
        areaServed: "IN",
        availableLanguage: ["English"],
      },
      {
        "@type": "ContactPoint",
        email: BRAND_INFO.supportEmail,
        contactType: "customer support",
        availableLanguage: ["English"],
      },
    ],
    sameAs: BRAND_INFO.sameAs,
  };
}

export function buildWebsiteSchema(siteUrl = getSiteUrl()) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    url: siteUrl,
    name: "IGNITE — HRMS, Workforce & Field Sales Management System",
    description:
      "All-in-one HRMS, employee management, payroll, attendance, task management, and field sales CRM platform.",
    publisher: {
      "@id": `${siteUrl}/#organization`,
    },
    inLanguage: "en",
  };
}

export function buildSoftwareSchema(
  siteUrl = getSiteUrl(),
  {
    idSuffix = "software",
    name = "IGNITE Platform — HRMS & Business Management System",
    url = siteUrl,
    description = "Cloud-based Human Resource Management System (HRMS), workforce operations, and field sales management software.",
    featureList = [
      "Employee Management & Directory",
      "Attendance & Work Schedule Tracking",
      "Leave Policies & Approval Workflows",
      "Payroll Processing & Digital Payslips",
      "Role-Based Access Control (RBAC)",
      "Team & Task Management",
      "Field Sales Lead & Customer Visit Tracking",
      "Real-Time Operational Dashboards",
    ],
  } = {}
) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${siteUrl}/#${idSuffix}`,
    name,
    url,
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Human Resource Management System, Workforce Management, Field Sales CRM",
    operatingSystem: "Web, Android, iOS",
    description,
    featureList,
    brand: {
      "@id": `${siteUrl}/#organization`,
    },
    publisher: {
      "@id": `${siteUrl}/#organization`,
    },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
      description: "Contact IGNITE for tailored business plans and onboarding.",
      url: `${siteUrl}/contact`,
    },
  };
}

export function buildFaqSchema(faqs = []) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function buildHowToSchema(siteUrl = getSiteUrl()) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "How to Get Started with IGNITE HRMS & Operations Platform",
    description:
      "Streamline your HR, workforce, and field sales operations in four steps using IGNITE.",
    step: [
      {
        "@type": "HowToStep",
        position: 1,
        name: "Select",
        text: "Choose the IGNITE solution that fits your business needs, including HRMS, Field Sales, or the full connected platform.",
        url: `${siteUrl}/#our-solutions`,
      },
      {
        "@type": "HowToStep",
        position: 2,
        name: "Configure",
        text: "Configure your organization details, departments, designations, work schedules, leave policies, and business settings.",
        url: `${siteUrl}/signup`,
      },
      {
        "@type": "HowToStep",
        position: 3,
        name: "Onboard",
        text: "Onboard your employees and field teams and assign granular role-based access permissions.",
        url: `${siteUrl}/hrms`,
      },
      {
        "@type": "HowToStep",
        position: 4,
        name: "Operate",
        text: "Run daily HR, attendance, payroll, task, and field sales operations while monitoring real-time performance.",
        url: `${siteUrl}/workforce-management`,
      },
    ],
  };
}

export function buildBreadcrumbSchema(siteUrl = getSiteUrl(), items = []) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path.startsWith("http") ? item.path : `${siteUrl}${item.path}`,
    })),
  };
}

export function getRouteSeo(routeKey, custom = {}) {
  const siteUrl = getSiteUrl();
  const defaultImage = `${siteUrl}/og-image.png`;

  const routes = {
    home: {
      title: "IGNITE — Connected HRMS, Workforce & Field Sales Management System",
      description:
        "IGNITE is an all-in-one HRMS, workforce management, and field sales management system. Streamline employee records, attendance, leave, payroll, tasks, and field visits in one platform.",
      keywords:
        "IGNITE, IGNITE HRMS, HRMS system, human resource management system, employee management system, payroll management system, attendance management software, workforce management system, field sales management system, business operations platform",
      path: "/",
      ogType: "website",
      robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
      schemas: [
        buildOrganizationSchema(siteUrl),
        buildWebsiteSchema(siteUrl),
        buildSoftwareSchema(siteUrl),
        buildHowToSchema(siteUrl),
        buildFaqSchema(HOME_FAQS),
      ],
    },
    hrms: {
      title: "IGNITE HRMS — Human Resource, Attendance, Leave & Payroll Management System",
      description:
        "Explore IGNITE HRMS: complete human resource management software for employee management, attendance tracking, leave policies, payroll processing, recruitment, and performance management.",
      keywords:
        "IGNITE HRMS, HRMS system, HR software, payroll management software, attendance tracking system, leave management software, employee self service portal, HR management system India",
      path: "/hrms",
      ogType: "website",
      robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
      schemas: [
        buildOrganizationSchema(siteUrl),
        buildSoftwareSchema(siteUrl, {
          idSuffix: "hrms",
          name: "IGNITE HRMS — Human Resource Management System",
          url: `${siteUrl}/hrms`,
          description:
            "Complete HRMS software for employee management, attendance, leave policies, payroll processing, payslips, departments, designations, and role-based access.",
          featureList: [
            "Employee Onboarding & Directory",
            "Daily Attendance & Work Schedules",
            "Leave Policies, Balances & Approvals",
            "Salary Structures & Automated Payroll",
            "Employee Self-Service Payslips",
            "Departments, Designations & Org Overview",
            "Granular Role-Based Permissions",
          ],
        }),
        buildBreadcrumbSchema(siteUrl, [
          { name: "Home", path: "/" },
          { name: "IGNITE HRMS", path: "/hrms" },
        ]),
        buildFaqSchema(HRMS_FAQS),
      ],
    },
    fieldSales: {
      title: "IGNITE Field Sales — Field Force, Lead & Customer Visit Management System",
      description:
        "Empower field sales reps and managers with IGNITE Field Sales: daily visit planning, lead management, GPS route & location tracking, field attendance, and live sales monitoring.",
      keywords:
        "IGNITE Field Sales, field sales management system, field force tracking software, lead management CRM, customer visit tracking app, sales monitoring system",
      path: "/field-sales-management",
      ogType: "website",
      robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
      schemas: [
        buildOrganizationSchema(siteUrl),
        buildSoftwareSchema(siteUrl, {
          idSuffix: "field-sales",
          name: "IGNITE Field Sales — Field Force & Visit Management System",
          url: `${siteUrl}/field-sales-management`,
          description:
            "Field sales CRM and operations software for lead tracking, customer visit logs, field attendance, location visibility, and sales team analytics.",
          featureList: [
            "Lead Management & Pipeline Tracking",
            "Customer Visit Scheduling & Notes",
            "Field Attendance & Location Tracking",
            "Sales Activity Monitoring",
            "Managerial Team Dashboards",
          ],
        }),
        buildBreadcrumbSchema(siteUrl, [
          { name: "Home", path: "/" },
          { name: "IGNITE Field Sales", path: "/field-sales-management" },
        ]),
        buildFaqSchema(FIELD_SALES_FAQS),
      ],
    },
    workforce: {
      title: "IGNITE Workforce Management — Teams, Tasks & Business Operations System",
      description:
        "Manage teams, tasks, work schedules, holidays, role permissions, and cross-functional workflows in IGNITE's unified business management system.",
      keywords:
        "workforce management system, business management system, task management software, team collaboration system, operations management platform, IGNITE platform",
      path: "/workforce-management",
      ogType: "website",
      robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
      schemas: [
        buildOrganizationSchema(siteUrl),
        buildSoftwareSchema(siteUrl, {
          idSuffix: "workforce",
          name: "IGNITE Workforce & Business Operations Management System",
          url: `${siteUrl}/workforce-management`,
          description:
            "Unified workforce and business operations management system connecting teams, tasks, schedules, HR workflows, and operational analytics.",
          featureList: [
            "Centralized Team & Task Management",
            "Role-Based Access & Permissions",
            "Work Schedules & Holiday Calendars",
            "Organization Structure Overview",
            "Web & Mobile Workforce Accessibility",
          ],
        }),
        buildBreadcrumbSchema(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Workforce Management", path: "/workforce-management" },
        ]),
        buildFaqSchema(WORKFORCE_FAQS),
      ],
    },
    contact: {
      title: "Contact IGNITE — Request a Demo or HRMS & Field Sales Consultation",
      description:
        "Contact IGNITE Technologies in Bengaluru, India to schedule a demo of IGNITE HRMS, Field Sales, and Workforce Management software.",
      keywords:
        "contact IGNITE, IGNITE HRMS demo, IGNITE Technologies Bengaluru, HR software inquiry",
      path: "/contact",
      ogType: "website",
      robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
      schemas: [
        buildOrganizationSchema(siteUrl),
        {
          "@context": "https://schema.org",
          "@type": "ContactPage",
          "@id": `${siteUrl}/contact#webpage`,
          url: `${siteUrl}/contact`,
          name: "Contact IGNITE",
          description:
            "Get in touch with the IGNITE team for product demos, onboarding, and business inquiries.",
          isPartOf: { "@id": `${siteUrl}/#website` },
        },
        buildBreadcrumbSchema(siteUrl, [
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ]),
      ],
    },
    login: {
      title: "Sign In | IGNITE HRMS & Operations Platform",
      description: "Sign in to access your IGNITE HRMS, workforce, and field sales workspace.",
      keywords: "IGNITE login, IGNITE HRMS login",
      path: "/login",
      ogType: "website",
      robots: "noindex, nofollow",
      schemas: [],
    },
    signup: {
      title: "Get Started | Create Your IGNITE Company Account",
      description: "Create your IGNITE account to configure your organization, HRMS, and field sales operations.",
      keywords: "IGNITE signup, IGNITE HRMS signup",
      path: "/signup",
      ogType: "website",
      robots: "noindex, nofollow",
      schemas: [],
    },
    private: {
      title: "IGNITE Workspace",
      description: "IGNITE internal management workspace.",
      keywords: "IGNITE",
      path: "/",
      ogType: "website",
      robots: "noindex, nofollow",
      schemas: [],
    },
  };

  const base = routes[routeKey] || routes.home;
  const path = custom.path ?? base.path;
  const canonicalUrl = `${siteUrl}${path === "/" ? "/" : path}`;

  return {
    ...base,
    ...custom,
    siteUrl,
    canonicalUrl,
    ogImage: custom.ogImage || defaultImage,
    ogImageAlt:
      custom.ogImageAlt ||
      "IGNITE — Connected HRMS, Workforce & Field Sales Management System",
  };
}

export function renderSeoHeadMarkup(seo) {
  const escapeHtml = (value) =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const schemasMarkup = (seo.schemas || [])
    .map(
      (schema) =>
        `<script type="application/ld+json" data-ignite-seo="true">${JSON.stringify(schema)}</script>`
    )
    .join("\n    ");

  return [
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`,
    seo.keywords
      ? `<meta name="keywords" content="${escapeHtml(seo.keywords)}" />`
      : "",
    `<meta name="robots" content="${escapeHtml(seo.robots || "index, follow")}" />`,
    `<meta name="author" content="IGNITE Technologies Pvt. Ltd." />`,
    `<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`,
    `<meta property="og:site_name" content="IGNITE" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:type" content="${escapeHtml(seo.ogType || "website")}" />`,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(seo.ogImage)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeHtml(seo.ogImageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(seo.ogImage)}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(seo.ogImageAlt)}" />`,
    schemasMarkup,
  ]
    .filter(Boolean)
    .join("\n    ");
}
