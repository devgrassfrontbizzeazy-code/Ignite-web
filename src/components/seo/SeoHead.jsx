import { useContext, useEffect } from "react";
import { getRouteSeo } from "../../seo/seoConfig";
import { SeoContext } from "../../seo/seoContextValue";

function upsertMeta(attrName, attrValue, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertLink(rel, href) {
  if (!href) return;
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

export default function SeoHead({ routeKey = "home", custom = {} }) {
  const onCollect = useContext(SeoContext);
  const customKey = JSON.stringify(custom);
  const seo = getRouteSeo(routeKey, custom);

  if (typeof onCollect === "function") {
    onCollect(seo);
  }

  useEffect(() => {
    const parsedCustom = customKey ? JSON.parse(customKey) : {};
    const activeSeo = getRouteSeo(routeKey, parsedCustom);

    document.title = activeSeo.title;

    upsertMeta("name", "description", activeSeo.description);
    if (activeSeo.keywords) {
      upsertMeta("name", "keywords", activeSeo.keywords);
    }
    upsertMeta("name", "robots", activeSeo.robots || "index, follow");
    upsertLink("canonical", activeSeo.canonicalUrl);

    upsertMeta("property", "og:site_name", "IGNITE");
    upsertMeta("property", "og:type", activeSeo.ogType || "website");
    upsertMeta("property", "og:title", activeSeo.title);
    upsertMeta("property", "og:description", activeSeo.description);
    upsertMeta("property", "og:url", activeSeo.canonicalUrl);
    upsertMeta("property", "og:image", activeSeo.ogImage);
    upsertMeta("property", "og:image:alt", activeSeo.ogImageAlt);

    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", activeSeo.title);
    upsertMeta("name", "twitter:description", activeSeo.description);
    upsertMeta("name", "twitter:image", activeSeo.ogImage);
    upsertMeta("name", "twitter:image:alt", activeSeo.ogImageAlt);

    const existing = document.head.querySelectorAll(
      'script[type="application/ld+json"][data-ignite-seo="true"]'
    );
    existing.forEach((node) => node.remove());

    (activeSeo.schemas || []).forEach((schema) => {
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.setAttribute("data-ignite-seo", "true");
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
    });
  }, [routeKey, customKey]);

  return null;
}
