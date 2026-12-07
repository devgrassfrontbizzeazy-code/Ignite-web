import SolutionLandingTemplate from "../../components/landingPage/SolutionLanding/SolutionLandingTemplate";
import { FIELD_SALES_FAQS } from "../../seo/seoConfig";
import fieldSalesImage from "../../assets/landing/field-sales.png";

export default function FieldSalesSolutionPage() {
  return (
    <SolutionLandingTemplate
      routeKey="fieldSales"
      breadcrumbLabel="IGNITE Field Sales"
      eyebrow="IGNITE FIELD SALES MANAGEMENT SYSTEM"
      titleMain="Empower field sales teams to"
      titleAccent="sell smarter and stay aligned"
      heroSummary="IGNITE Field Sales connects lead management, customer visit logging, field attendance, location visibility, and sales performance monitoring in one mobile-ready management system."
      aeoQuestion="What is IGNITE Field Sales Management System?"
      aeoAnswer="IGNITE Field Sales is a dedicated field force and sales management module integrated directly with IGNITE HRMS. It helps field sales representatives plan daily visits, capture customer notes and follow-ups, track leads, and log field attendance while giving sales managers real-time operational visibility."
      accentTheme="orange"
      visualImage={fieldSalesImage}
      visualAlt="IGNITE Field Sales Mobile Screens for visit planning, lead tracking, and sales monitoring"
      highlights={[
        "Lead & Pipeline Management",
        "Customer Visit Planning & Logs",
        "Field Attendance Tracking",
        "Location & Route Visibility",
        "Real-Time Sales Monitoring",
        "Synced with IGNITE HRMS",
      ]}
      modules={[
        {
          title: "Daily Visit Planning",
          description:
            "Give field reps a structured daily schedule of prioritized tasks, assigned leads, and planned customer visits.",
        },
        {
          title: "Customer Visit Logging",
          description:
            "Log on-site visit details, meeting outcomes, notes, and follow-up actions directly from the field.",
        },
        {
          title: "Lead Management",
          description:
            "Capture, assign, edit, and progress sales leads across stages with clear ownership and activity history.",
        },
        {
          title: "Field Attendance & Location",
          description:
            "Combine field check-ins and route timeline tracking so managers verify field coverage effortlessly.",
        },
        {
          title: "Sales Manager Dashboard",
          description:
            "Monitor team activity, visit completion rates, and regional sales execution from a single managerial view.",
        },
        {
          title: "Unified HR & Payroll Sync",
          description:
            "Because Field Sales lives inside IGNITE, team rosters, roles, attendance, and payroll stay connected automatically.",
        },
      ]}
      faqs={FIELD_SALES_FAQS}
      faqTitleMain="IGNITE Field Sales "
      faqTitleAccent="frequently asked questions"
      faqSubtitle="Learn how IGNITE helps field sales teams plan visits, track leads, and stay synchronized with HR."
      relatedLinks={[
        {
          to: "/hrms",
          title: "IGNITE HRMS Software",
          description:
            "Automate employee records, attendance, leave policies, payroll processing, and payslips.",
        },
        {
          to: "/workforce-management",
          title: "IGNITE Workforce & Operations Management",
          description:
            "Connect teams, tasks, departments, and approvals across office and field operations.",
        },
      ]}
    />
  );
}
