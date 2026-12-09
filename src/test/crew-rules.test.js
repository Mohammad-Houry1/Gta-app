import { describe, expect, it } from "vitest";
import { proximity, ranks, relationshipTier } from "../components/crew/data";
describe("Crew rules", () => {
  it("links friends within 150 metres", () => {
    expect(proximity(149)).toBe("linked");
  });
  it("uses nearby state from 150 metres through 2 kilometres", () => {
    expect(proximity(150)).toBe("nearby");
    expect(proximity(2000)).toBe("nearby");
  });
  it("uses weak signal above 2 kilometres", () => {
    expect(proximity(2001)).toBe("weak");
  });
  it("uses the six crew ranks in order", () => {
    expect(ranks).toEqual([
      "Strangers",
      "Associates",
      "Partners",
      "Day Ones",
      "Ride or Die",
      "Vice City Legends",
    ]);
  });
  it("changes each heart tier at its score boundary", () => {
    expect([0, 39, 40, 69, 70, 89, 90, 100].map((score) => relationshipTier(score).id)).toEqual([
      "strained",
      "strained",
      "warming",
      "warming",
      "in-sync",
      "in-sync",
      "unbreakable",
      "unbreakable",
    ]);
  });
});
