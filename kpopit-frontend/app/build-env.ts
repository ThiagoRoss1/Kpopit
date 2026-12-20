/// <reference types="node" />
import { loadEnv } from "vite";

// For files that run in Node (routes.ts, react-router.config.ts), where Vite hasn't loaded the
// VITE_* values yet: read them the same way. Isolated E2E runs pass everything through the process
// env (no .env files).
export const buildEnv: Record<string, string | undefined> = process.env.E2E_ISOLATED === "true"
  ? process.env
  : { ...loadEnv(process.env.NODE_ENV === "production" ? "production" : "development", process.cwd(), "VITE_"), ...process.env };

/** The whole site is the maintenance page: one route, no API at build time or in the browser. */
export const MAINTENANCE = buildEnv.VITE_MAINTENANCE_MODE === "true";
