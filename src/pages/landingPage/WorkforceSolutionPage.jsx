import SolutionLandingTemplate from "../../components/landingPage/SolutionLanding/SolutionLandingTemplate";
import { WORKFORCE_FAQS } from "../../seo/seoConfig";
import heroImage from "../../assets/landing/hero.jpg";

export default function WorkforceSolutionPage() {
  return (
    <SolutionLandingTemplate
      routeKey="workforce"
      breadcrumbLabel="Workforce Management"
      eyebrow="IGNITE WORKFORCE & OPERATIONS MANAGEMENT"
      titleMain="One connected system for"
      titleAccent="teams, tasks & business operations"
      heroSummary="Replace fragmented tools with IGNITE. Coordinate teams, tasks, schedules, HR workflows, and field execution in a single scalable business management system."
      aeoQuestion="What is IGNITE Workforce & Business Management System?"
      aeoAnswer="IGNITE is an integrated workforce and business operations management platform that connects HR administration, team collaboration, task management, attendance, payroll, and field sales operations. Organizations use IGNITE as a central operating system to eliminate manual handoffs and gain real-time visibility across every department."
      accentTheme="teal"
      visualImage={heroImage}
      visualAlt="IGNITE Connected Workforce and Business Operations Management Dashboard"
      highlights={[
        "Centralized Team & Task Tracking",
        "Unified HRMS + Field Sales",
        "Granular Role-Based Access",
        "Automated Approval Workflows",
        "Real-Time Operational Analytics",
        "Web & Mobile Accessibility",
      ]}
      modules={[
        {
          title: "Teams & Work Management",
          description:
            "Organize cross-functional teams, assign team leads, and keep operational initiatives aligned with company goals.",
        },
        {
          title: "Universal Task Tracking",
          description:
            "Create, assign, and track task details and deadlines across every employee and department in real time.",
        },
        {
          title: "Departments & Designations",
          description:
            "Model your exact organizational hierarchy with clean department structures, reporting lines, and job roles.",
        },
        {
          title: "Workflow & Leave Automation",
          description:
            "Eliminate manual email chasing with structured leave approvals, policy rules, and instant notifications.",
        },
        {
          title: "Operational Visibility",
          description:
            "Give leadership live metrics across attendance, workforce capacity, payroll readiness, and field sales execution.",
        },
        {
          title: "Scalable Multi-Tenant Architecture",
          description:
            "Built to grow seamlessly from small teams to multi-department enterprises with strict tenant isolation.",
        },
      ]}
      faqs={WORKFORCE_FAQS}
      faqTitleMain="Workforce Management "
      faqTitleAccent="frequently asked questions"
      faqSubtitle="How IGNITE unifies teams, tasks, HR, and field operations into one management system."
      relatedLinks={[
        {
          to: "/hrms",
          title: "IGNITE HRMS System",
          description:
            "Deep dive into employee records, attendance, leave policies, payroll, and self-service payslips.",
        },
        {
          to: "/field-sales-management",
          title: "IGNITE Field Sales System",
          description:
            "Equip field teams with visit tracking, lead pipelines, and live sales activity monitoring.",
        },
      ]}
    />
  );
}
