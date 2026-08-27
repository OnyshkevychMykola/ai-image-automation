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

  it("rejects duplicate element ids", () => {
    expect(() =>
      parseElementJob({
        ...valid,
        elements: [
          { id: "chips", description: "a" },
          { id: "chips", description: "b" },
        ],
      }),
    ).toThrow(/unique/);
  });

  it("rejects more than four elements", () => {
    expect(() =>
      parseElementJob({
        ...valid,
        elements: [1, 2, 3, 4, 5].map((n) => ({ id: `e${n}`, description: "x" })),
      }),
    ).toThrow();
  });
});
