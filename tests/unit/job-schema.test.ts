import { describe, expect, it } from "vitest";
import { parseElementJob } from "../../src/domain/job.ts";

describe("parseElementJob", () => {
  const valid = {
    jobId: "casino-set-001",
    elements: [
      { id: "chips", description: "white and gold poker chip stacks" },
      { id: "gift-box", description: "green gift box with gold ribbon" },
    ],
  };

  it("accepts a job with unique element ids", () => {
    const job = parseElementJob(valid);
    expect(job.jobId).toBe("casino-set-001");
    expect(job.elements).toHaveLength(2);
    expect(job.stylePrompt).toContain("3D");
  });

  it("rejects an unsafe jobId", () => {
    expect(() => parseElementJob({ ...valid, jobId: "../x" })).toThrow(/jobId/);
  });

  it("accepts duplicate element ids, so a user can generate multiple variants of one element", () => {
    const job = parseElementJob({
      ...valid,
      elements: [
        { id: "chips", description: "a" },
        { id: "chips", description: "b" },
      ],
    });
    expect(job.elements).toHaveLength(2);
  });

  it("accepts up to ten elements", () => {
    const job = parseElementJob({
      ...valid,
      elements: Array.from({ length: 10 }, (_, n) => ({ id: `e${n}`, description: "x" })),
    });
    expect(job.elements).toHaveLength(10);
  });

  it("rejects more than ten elements", () => {
    expect(() =>
      parseElementJob({
        ...valid,
        elements: Array.from({ length: 11 }, (_, n) => ({ id: `e${n}`, description: "x" })),
      }),
    ).toThrow();
  });
});
