import type { Href } from "expo-router";

/**
 * The session screen for `session`. `fromResume` marks the route as opened
 * from the Resume card's Edit, the only way the screen shows the session in
 * progress (R-PROG-2b).
 */
export function sessionRoute(session: { id: number }, opts?: { fromResume?: boolean }): Href {
  return {
    pathname: "/progress/session/[sessionId]",
    params: { sessionId: String(session.id), ...(opts?.fromResume ? { from: "resume" } : {}) },
  };
}
