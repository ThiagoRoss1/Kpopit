/// <reference types="node" />
import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";
import { buildEnv, MAINTENANCE } from "./build-env.ts";

// Without the flag the route doesn't exist, so the admin code isn't in the build at all.
const ADMIN_ROUTE = buildEnv.VITE_ADMIN_ENABLED === "true" ? buildEnv.VITE_ADMIN_ROUTE?.replace(/^\/+/, "") : undefined;

// The dev InkIt catalogue lists every idol by name: dev server only, never in a production build.
const DEV_TOOLS = process.env.NODE_ENV !== "production";

const siteRoutes: RouteConfig = [
  layout("routes/main-layout.tsx", [
    index("routes/home.tsx"),
    route("login", "routes/auth.tsx", { id: "login" }),
    route("register", "routes/auth.tsx", { id: "register" }),
    route("forgot-password", "routes/forgot-password.tsx"),
    route("reset-password", "routes/reset-password.tsx"),
    route("verify-email", "routes/verify-email.tsx"),
    route("confirm-email-change", "routes/confirm-email-change.tsx"),
    route("revert-email-change", "routes/revert-email-change.tsx"),
    route("classic", "routes/classic.tsx"),
    route("blurry", "routes/blurry.tsx"),
    route("pixelated", "routes/pixelated.tsx"),
    route("collections", "routes/collections.tsx"),
    route("collections/:collectionId/:slug", "routes/collection-album.tsx"),
    route("idols", "routes/idols.tsx"),
    route("idols/:id/:slug", "routes/idol.tsx"),
    route("privacy-policy", "routes/privacy-policy.tsx"),
    route("contact", "routes/contact.tsx"),
    route("about", "routes/about.tsx"),
    route("how-to-play", "routes/how-to-play.tsx"),
    route("faq", "routes/faq.tsx"),
    route("blog", "routes/blog.tsx"),
    route("blog/:slug", "routes/blog-post.tsx"),
    route("changelog", "routes/changelog.tsx"),
    route("albums", "routes/albums.tsx"),
    route("albums/:id/:slug", "routes/album.tsx"),
    // Flag-gated (inkit, calendar, idol_xp): the page itself shows the 404 when the flag is off.
    route("inkit", "routes/inkit.tsx"),
    route("calendar", "routes/calendar.tsx"),
    route("idol-xp", "routes/idol-xp.tsx"),
    route("profile/:username", "routes/profile.tsx"),
    route("ink-the-stage", "routes/ink-the-stage.tsx"),
    ...(ADMIN_ROUTE ? [route(ADMIN_ROUTE, "routes/admin.tsx")] : []),
    ...(DEV_TOOLS ? [route("dev/inkit-catalogue", "routes/dev-inkit-catalogue.tsx")] : []),
    // Unknown paths get the 404 page.
    route("*", "routes/catch-all.tsx"),
  ]),
];

// Root draws the maintenance page itself; these only make every address reach it, with none of the
// pages' loaders (which call the API).
const maintenanceRoutes: RouteConfig = [
  index("routes/catch-all.tsx"),
  route("*", "routes/catch-all.tsx", { id: "maintenance" }),
];

export default MAINTENANCE ? maintenanceRoutes : siteRoutes;
