import { SeoContext } from "./seoContextValue";

export function SeoProvider({ onCollect = null, children }) {
  return <SeoContext.Provider value={onCollect}>{children}</SeoContext.Provider>;
}
