import SolutionLandingTemplate from "../../components/landingPage/SolutionLanding/SolutionLandingTemplate";
import { HRMS_FAQS } from "../../seo/seoConfig";
import hrmsImage from "../../assets/landing/hrms.png";

export default function HrmsSolutionPage() {
  return (
    <SolutionLandingTemplate
      routeKey="hrms"
      breadcrumbLabel="IGNITE HRMS"
      eyebrow="IGNITE HUMAN RESOURCE MANAGEMENT SYSTEM"
      titleMain="Modern HRMS software for"
      titleAccent="people, attendance & payroll"
      heroSummary="IGNITE HRMS centralizes employee records, daily attendance, custom leave policies, holiday calendars, payroll runs, and role-based permissions in one automated human resource management system."
      aeoQuestion="What is IGNITE HRMS?"
      aeoAnswer="IGNITE HRMS is a cloud-based Human Resource Management System designed for growing organizations. It unifies employee onboarding, organizational structure, shift and work schedules, attendance tracking, leave policy enforcement, automated salary structures and payroll processing, and employee self-service payslips inside a single secure workspace."
      accentTheme="teal"
      visualImage={hrmsImage}
      visualAlt="IGNITE HRMS Dashboard showing employee management, attendance, leave, and payroll"
      highlights={[
        "Employee Directory & Onboarding",
        "Attendance & Work Schedules",
        "Custom Leave Policies & Holidays",
        "Salary Structures & Payroll Runs",
        "Employee Self-Service Payslips",
        "Granular Role-Based Permissions",
      ]}
      modules={[
        {
          title: "Employee & Org Management",
          description:
            "Manage employee profiles, invitations, departments, designations, and company setup with a centralized organization overview.",
        },
        {
          title: "Attendance & Work Schedules",
          description:
            "Configure company work schedules, track daily employee check-ins, and maintain accurate attendance visibility across teams.",
        },
        {
          title: "Leave Policies & Holidays",
          description:
            "Define annual leave entitlements, leave types, approval workflows, and regional holiday calendars with automatic balance tracking.",
        },
        {
          title: "Payroll & Salary Structures",
          description:
            "Build reusable salary structures, process monthly payroll runs, review payroll history, and publish downloadable employee payslips.",
        },
        {
          title: "Roles & Access Control (RBAC)",
          description:
            "Assign fine-grained permissions across owners, HR admins, managers, and employees so sensitive HR and payroll data stays protected.",
        },
        {
          title: "Employee Self-Service Portal",
          description:
            "Empower staff to update profiles, view holidays, apply for leave, track tasks, and access monthly payslips without HR bottlenecks.",
        },
      ]}
      faqs={HRMS_FAQS}
      faqTitleMain="IGNITE HRMS "
      faqTitleAccent="frequently asked questions"
      faqSubtitle="Key answers about IGNITE's human resource, attendance, leave, and payroll management capabilities."
      relatedLinks={[
        {
          to: "/field-sales-management",
          title: "IGNITE Field Sales Management",
          description:
            "Manage field sales reps, leads, customer visits, location tracking, and team sales performance.",
        },
        {
          to: "/workforce-management",
          title: "IGNITE Workforce & Operations Management",
          description:
            "Coordinate teams, tasks, work schedules, and cross-functional workflows across your entire organization.",
        },
      ]}
    />
  );
}
