import PageMeta from "../../src/components/Seo/PageMeta";
import { useHydrated } from "../../src/hooks/useHydrated";
import DevInkItCatalogue from "../../src/pages/DevInkItCatalogue/DevInkItCatalogue";

// Development only (registered in routes.ts outside production builds): never indexed, browser-only.
export default function DevInkItCatalogueRoute() {
  const hydrated = useHydrated();
  return (
    <>
      <PageMeta title="InkIt catalogue (dev)" description="Development check of the InkIt files." path="/dev/inkit-catalogue" noindex />
      {hydrated && <DevInkItCatalogue />}
    </>
  );
}
