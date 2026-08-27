export type ElementPromptInput = {
  description: string;
  stylePrompt: string;
  matteColor: string;
  negativePrompt: string;
  supportsNegativePrompt: boolean;
};

export type ElementPrompt = {
  positive: string;
  negative?: string;
};

export function buildElementPrompt(input: ElementPromptInput): ElementPrompt {
  const positive = [
    "Create only the following decorative visual element or cohesive element cluster:",
    `${input.description}.`,
    "",
    "Visual style:",
    input.stylePrompt,
    "",
    "Composition requirements:",
    "- isolated central subject with generous padding;",
    `- plain solid ${input.matteColor} background;`,
    "- no floor, room, scenery, frame, or border unless explicitly requested;",
    "- no extra caption, watermark, or website UI around the object;",
    "- object-intrinsic markings (card ranks, coin symbols) only if the description asks for them;",
    "- suitable for background removal as a transparent PNG asset.",
  ];

  if (!input.supportsNegativePrompt) {
    positive.push("", `Do not include: ${input.negativePrompt}.`);
    return { positive: positive.join("\n") };
  }

  return { positive: positive.join("\n"), negative: input.negativePrompt };
}
