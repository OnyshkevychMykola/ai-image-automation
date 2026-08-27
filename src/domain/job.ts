import { z } from "zod";

const JOB_ID = /^[a-zA-Z0-9._-]+$/;
const ELEMENT_ID = /^[a-zA-Z0-9._-]+$/;

const elementSchema = z.object({
  id: z.string().regex(ELEMENT_ID),
  description: z.string().min(1),
});

export const elementJobSchema = z
  .object({
    jobId: z.string().regex(JOB_ID, "jobId must be a safe directory name"),
    stylePrompt: z
      .string()
      .min(1)
      .default(
        "glossy premium 3D product icon, smooth studio lighting, clean materials, isolated object, high contrast",
      ),
    negativePrompt: z
      .string()
      .min(1)
      .default("watermark, caption, poster, website UI, laptop, phone, scenery, room, frame, border, blurry"),
    matteColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#FFFFFF"),
    elements: z.array(elementSchema).min(1).max(4),
  })
  .superRefine((job, ctx) => {
    const ids = job.elements.map((element) => element.id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", message: "element ids must be unique", path: ["elements"] });
    }
  });

export type ElementJob = z.infer<typeof elementJobSchema>;

export function parseElementJob(input: unknown): ElementJob {
  return elementJobSchema.parse(input);
}
