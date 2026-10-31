import { sessionRoute } from "@/utils/routes";

describe("routes", () => {
  test("U-08: sessionRoute returns the pathname with sessionId and startedAt as strings", () => {
    expect(sessionRoute({ id: 7, startedAt: "2026-10-21T10:00:00.000Z" })).toEqual({
      pathname: "/progress/session/[sessionId]",
      params: { sessionId: "7", startedAt: "2026-10-21T10:00:00.000Z" },
    });
  });
});
