import { sessionRoute } from "@/utils/routes";

describe("routes", () => {
  test("U-08: sessionRoute returns the pathname with sessionId as a string", () => {
    expect(sessionRoute({ id: 7 })).toEqual({
      pathname: "/progress/session/[sessionId]",
      params: { sessionId: "7" },
    });
  });

  test("U-35 R-PROG-2b: sessionRoute marks a route opened from the Resume card, and only then", () => {
    expect(sessionRoute({ id: 7 }, { fromResume: true })).toEqual({
      pathname: "/progress/session/[sessionId]",
      params: { sessionId: "7", from: "resume" },
    });
    expect(sessionRoute({ id: 7 }, { fromResume: false })).toEqual(sessionRoute({ id: 7 }));
  });
});
