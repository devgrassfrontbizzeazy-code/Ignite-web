import { renderToString } from "react-dom/server";
import { StaticRouter, Routes, Route } from "react-router-dom";
import { SeoProvider } from "./seo/SeoContext";
import { getRouteSeo } from "./seo/seoConfig";
import HomePage from "./pages/landingPage/HomePage";
import HrmsSolutionPage from "./pages/landingPage/HrmsSolutionPage";
import FieldSalesSolutionPage from "./pages/landingPage/FieldSalesSolutionPage";
import WorkforceSolutionPage from "./pages/landingPage/WorkforceSolutionPage";
import Contact from "./components/landingPage/Contact/Contact";

export const PUBLIC_ROUTES = [
  "/",
  "/hrms",
  "/field-sales-management",
  "/workforce-management",
  "/contact",
];

export function renderPublicRoute(url) {
  let collectedSeo = null;

  const html = renderToString(
    <SeoProvider
      onCollect={(seo) => {
        collectedSeo = seo;
      }}
    >
      <StaticRouter location={url}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/hrms" element={<HrmsSolutionPage />} />
          <Route
            path="/field-sales-management"
            element={<FieldSalesSolutionPage />}
          />
          <Route
            path="/workforce-management"
            element={<WorkforceSolutionPage />}
          />
          <Route path="/contact" element={<Contact />} />
        </Routes>
      </StaticRouter>
    </SeoProvider>
  );

  return {
    html,
    seo: collectedSeo || getRouteSeo("home"),
  };
}
