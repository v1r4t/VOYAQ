import { describe, expect, it } from "vitest";
import { isPublicRoute } from "@/lib/public-routes";

describe("isPublicRoute", () => {
  it("allows the presentation route and its assets", () => {
    expect(isPublicRoute("/presentation")).toBe(true);
    expect(isPublicRoute("/presentation/index.html")).toBe(true);
    expect(isPublicRoute("/presentation/assets/hero.webp")).toBe(true);
  });

  it("keeps app routes protected", () => {
    expect(isPublicRoute("/dashboard")).toBe(false);
    expect(isPublicRoute("/workspace/test-squad-1")).toBe(false);
    expect(isPublicRoute("/trip/test-squad-1")).toBe(false);
    expect(isPublicRoute("/join/goa-trip-abc")).toBe(false);
  });

  it("keeps API routes protected even when the path looks static", () => {
    expect(isPublicRoute("/api/news")).toBe(false);
    expect(isPublicRoute("/api/data.json")).toBe(false);
  });
});
