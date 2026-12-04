import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { HOME_FAQS } from "../../../seo/seoConfig";
import "./FAQSection.css";

const COMPARISON_ROWS = [
  {
    capability: "Human Resource Management (HRMS)",
    ignite: "Employee directory, onboarding, departments, designations, RBAC",
    traditional: "Spreadsheets or separate HR database",
  },
  {
    capability: "Attendance, Leave & Schedules",
    ignite: "Daily attendance, custom leave policies, holiday calendars, work shifts",
    traditional: "Manual logs and email approvals",
  },
  {
    capability: "Payroll & Payslips",
    ignite: "Salary structures, automated payroll runs, employee self-service payslips",
    traditional: "Disconnected accounting or manual CSV exports",
  },
  {
    capability: "Workforce, Teams & Tasks",
    ignite: "Teams, task boards, operational dashboards, role-scoped visibility",
    traditional: "Standalone chat and fragmented task apps",
  },
  {
    capability: "Field Sales & Visit Tracking",
    ignite: "Lead management, daily visit plans, customer visit logs, field attendance",
    traditional: "Separate CRM with no HR/attendance sync",
  },
];

export default function FAQSection({
  faqs = HOME_FAQS,
  eyebrow = "ANSWERS & PLATFORM OVERVIEW",
  titleMain = "Frequently asked ",
  titleAccent = "questions",
  subtitle = "Direct answers on how IGNITE unifies HRMS, payroll, workforce operations, and field sales management.",
  showComparison = true,
}) {
  const [openIndex, setOpenIndex] = useState(0);

  const toggleItem = (idx) => {
    setOpenIndex((prev) => (prev === idx ? -1 : idx));
  };

  return (
    <section
      className="ignite-faq-section"
      id="faqs"
      aria-label="Frequently Asked Questions about IGNITE"
    >
      <div className="ignite-faq__container">
        {showComparison && (
          <div className="ignite-geo-summary" aria-label="IGNITE Platform Capabilities Summary">
            <div className="ignite-faq__header">
              <div className="ignite-faq__eyebrow-wrap">
                <span className="ignite-faq__eyebrow">PLATFORM AT A GLANCE</span>
                <div className="ignite-faq__eyebrow-line" aria-hidden="true" />
              </div>
              <h2 className="ignite-faq__title">
                <span className="ignite-faq__title-dark">One management system. </span>
                <span className="ignite-faq__title-accent">Built for every team.</span>
              </h2>
              <p className="ignite-faq__subtitle">
                IGNITE connects human resource management, payroll, workforce collaboration, and field sales execution in a single source of truth.
              </p>
            </div>

            <div className="ignite-geo-table-wrap">
              <table className="ignite-geo-table">
                <thead>
                  <tr>
                    <th scope="col">Management Area</th>
                    <th scope="col">IGNITE Unified Platform</th>
                    <th scope="col">Fragmented Tools</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.capability}>
                      <td>
                        <strong>{row.capability}</strong>
                      </td>
                      <td className="ignite-geo-table__highlight">{row.ignite}</td>
                      <td className="ignite-geo-table__muted">{row.traditional}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="ignite-faq__header">
          <div className="ignite-faq__eyebrow-wrap">
            <span className="ignite-faq__eyebrow">{eyebrow}</span>
            <div className="ignite-faq__eyebrow-line" aria-hidden="true" />
          </div>

          <h2 className="ignite-faq__title">
            <span className="ignite-faq__title-dark">{titleMain}</span>
            <span className="ignite-faq__title-accent">{titleAccent}</span>
          </h2>

          <p className="ignite-faq__subtitle">{subtitle}</p>
        </div>

        <div className="ignite-faq__list">
          {faqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `ignite-faq-answer-${idx}`;
            const buttonId = `ignite-faq-question-${idx}`;
            return (
              <article
                key={item.question}
                className={`ignite-faq__item ${isOpen ? "is-open" : ""}`}
              >
                <h3 className="ignite-faq__question-heading">
                  <button
                    id={buttonId}
                    type="button"
                    className="ignite-faq__question-btn"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleItem(idx)}
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      size={20}
                      className={`ignite-faq__chevron ${isOpen ? "is-rotated" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className={`ignite-faq__answer-wrap ${isOpen ? "is-open" : ""}`}
                >
                  <p className="ignite-faq__answer">{item.answer}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
