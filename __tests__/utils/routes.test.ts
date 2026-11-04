import { sessionRoute } from "@/utils/routes";

describe("routes", () => {
  test("U-08: sessionRoute returns the pathname with sessionId as a string", () => {
    expect(sessionRoute({ id: 7 })).toEqual({
      pathname: "/progress/session/[sessionId]",
      params: { sessionId: "7" },
    });
  });
});
