import type { Href } from "expo-router";

/** The session screen for `session`; its start time is passed along for the header. */
export function sessionRoute(session: { id: number; startedAt: string }): Href {
  return {
    pathname: "/progress/session/[sessionId]",
    params: { sessionId: String(session.id), startedAt: session.startedAt },
  };
}
