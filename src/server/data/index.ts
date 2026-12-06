// The ONLY data access entry point for pages (PLAN.md "The rule that makes the split work").
// Phase 2 replaces this re-export with a Supabase implementation exposing the same functions.
import "server-only";

export * from "./mock";
export type * from "./types";
