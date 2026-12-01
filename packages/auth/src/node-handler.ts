// 10S.18 (ADR-015 §11): Better Auth's own Node handler for the shared auth instance, mounted by the
// API on /api/auth/*. Exported from here so apps never import better-auth directly.
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.js";

export const authNodeHandler = toNodeHandler(auth);
