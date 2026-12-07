import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import SeoHead from "../../seo/SeoHead";
import Navbar from "../Navbar/Navbar";
import FAQSection from "../FAQSection/FAQSection";
import Footer from "../Footer/Footer";
import "./SolutionLanding.css";

export default function SolutionLandingTemplate({
  routeKey,
  breadcrumbLabel,
  eyebrow,
  titleMain,
  titleAccent,
  heroSummary,
  aeoQuestion,
  aeoAnswer,
  accentTheme = "teal",
  modules = [],
  highlights = [],
  visualImage,
  visualAlt,
  faqs = [],
  faqTitleMain,
  faqTitleAccent,
  faqSubtitle,
  relatedLinks = [],
}) {
  return (
    <div className={`solution-landing solution-landing--${accentTheme}`}>
      <SeoHead routeKey={routeKey} />
      <Navbar />

      <main className="sl-main">
        <section className="sl-hero">
          <div className="sl-container">
            <nav className="sl-breadcrumbs" aria-label="Breadcrumb">
              <Link to="/">Home</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{breadcrumbLabel}</span>
            </nav>

            <div className="sl-hero-grid">
              <div className="sl-hero-copy">
                <span className="sl-eyebrow">{eyebrow}</span>
                <h1 className="sl-title">
                  {titleMain}{" "}
                  <span className="sl-title-accent">{titleAccent}</span>
                </h1>
                <p className="sl-description">{heroSummary}</p>

                <div className="sl-actions">
                  <Link to="/signup" className="sl-btn sl-btn--primary">
                    <span>Get Started</span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                  <Link to="/contact" className="sl-btn sl-btn--secondary">
                    <span>Request a Demo</span>
                  </Link>
                </div>

                <ul className="sl-highlights">
                  {highlights.map((item) => (
                    <li key={item}>
                      <CheckCircle2 size={17} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {visualImage && (
                <div className="sl-hero-visual">
                  <img
                    src={visualImage}
                    alt={visualAlt}
                    className="sl-hero-image"
                  />
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="sl-aeo-block" aria-label={aeoQuestion}>
          <div className="sl-container">
            <article className="sl-aeo-card">
              <h2 className="sl-aeo-question">{aeoQuestion}</h2>
              <p className="sl-aeo-answer">{aeoAnswer}</p>
            </article>
          </div>
        </section>

        <section className="sl-modules" aria-label="Key Capabilities">
          <div className="sl-container">
            <div className="sl-section-head">
              <span className="sl-eyebrow">CORE MODULES</span>
              <h2 className="sl-section-title">
                Everything built into{" "}
                <span className="sl-title-accent">{breadcrumbLabel}</span>
              </h2>
            </div>

            <div className="sl-modules-grid">
              {modules.map((mod, idx) => (
                <article key={mod.title} className="sl-module-card">
                  <span className="sl-module-num">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <h3 className="sl-module-title">{mod.title}</h3>
                  <p className="sl-module-desc">{mod.description}</p>
                </article>
              ))}
            </div>

            {relatedLinks.length > 0 && (
              <div className="sl-related">
                <h2 className="sl-related-title">
                  Explore the complete IGNITE Management Ecosystem
                </h2>
                <div className="sl-related-grid">
                  {relatedLinks.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="sl-related-card"
                    >
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                      <span className="sl-related-cta">
                        Learn more <ArrowRight size={15} aria-hidden="true" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <FAQSection
          faqs={faqs}
          eyebrow="SOLUTION FAQS"
          titleMain={faqTitleMain}
          titleAccent={faqTitleAccent}
          subtitle={faqSubtitle}
          showComparison={false}
        />
      </main>

      <Footer />
    </div>
  );
}
