import type { Href } from "expo-router";

/** The session screen for `session`. */
export function sessionRoute(session: { id: number }): Href {
  return {
    pathname: "/progress/session/[sessionId]",
    params: { sessionId: String(session.id) },
  };
}
