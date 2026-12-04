import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build, loadEnv } from "vite";

const rootDir = process.cwd();
const distDir = path.join(rootDir, "dist");
const ssrOutDir = path.join(rootDir, ".ssr-tmp");

function resolveSiteUrl(env) {
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "";
  const vercelPreview = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "";

  return (
    env.VITE_SITE_URL ||
    process.env.VITE_SITE_URL ||
    vercelProd ||
    process.env.URL ||
    process.env.RENDER_EXTERNAL_URL ||
    vercelPreview ||
    "https://ignite.com"
  ).replace(/\/+$/, "");
}

async function prerender() {
  const env = loadEnv("production", rootDir, "");
  const siteUrl = resolveSiteUrl(env);
  process.env.VITE_SITE_URL = siteUrl;

  const templatePath = path.join(distDir, "index.html");
  if (!fs.existsSync(templatePath)) {
    throw new Error("dist/index.html not found. Run `vite build` before prerendering.");
  }

  const templateHtml = fs.readFileSync(templatePath, "utf-8");

  try {
    await build({
      root: rootDir,
      logLevel: "silent",
      build: {
        ssr: path.join(rootDir, "src", "entry-server.jsx"),
        outDir: ssrOutDir,
        emptyOutDir: true,
      },
    });

    const mjsPath = path.join(ssrOutDir, "entry-server.mjs");
    const jsPath = path.join(ssrOutDir, "entry-server.js");
    const serverEntryPath = fs.existsSync(mjsPath) ? mjsPath : jsPath;
    const serverEntry = await import(pathToFileURL(serverEntryPath).href);
    const { renderPublicRoute, PUBLIC_ROUTES } = serverEntry;
    const { renderSeoHeadMarkup } = await import(
      pathToFileURL(path.join(rootDir, "src", "seo", "seoConfig.js")).href
    );

    const seoBlockPattern =
      /<!-- IGNITE_SEO_START -->[\s\S]*?<!-- IGNITE_SEO_END -->/;

    for (const route of PUBLIC_ROUTES) {
      const { html, seo } = renderPublicRoute(route);
      const headMarkup = `<!-- IGNITE_SEO_START -->\n    ${renderSeoHeadMarkup(
        seo
      )}\n    <!-- IGNITE_SEO_END -->`;

      let pageHtml = templateHtml.replace(seoBlockPattern, headMarkup);
      pageHtml = pageHtml.replace(
        '<div id="root"></div>',
        `<div id="root">${html}</div>`
      );

      const targetFile =
        route === "/"
          ? path.join(distDir, "index.html")
          : path.join(distDir, route.replace(/^\/+/, ""), "index.html");

      fs.mkdirSync(path.dirname(targetFile), { recursive: true });
      fs.writeFileSync(targetFile, pageHtml, "utf-8");
      console.log(`[prerender] ${route} -> ${path.relative(rootDir, targetFile)}`);
    }

    if (siteUrl !== "https://ignite.com") {
      for (const staticFile of [
        "robots.txt",
        "sitemap.xml",
        "llms.txt",
        "llms-full.txt",
      ]) {
        const filePath = path.join(distDir, staticFile);
        if (fs.existsSync(filePath)) {
          const content = fs.readFileSync(filePath, "utf-8");
          fs.writeFileSync(
            filePath,
            content.replaceAll("https://ignite.com", siteUrl),
            "utf-8"
          );
        }
      }
    }
  } finally {
    fs.rmSync(ssrOutDir, { recursive: true, force: true });
  }
}

prerender().catch((err) => {
  console.error("[prerender] Failed:", err);
  process.exit(1);
});
