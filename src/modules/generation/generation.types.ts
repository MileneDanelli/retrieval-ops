export type GenerationInput = {
  systemPrompt: string;
  userPrompt: string;
  context: string;
};

export type GenerationResult = {
  text: string;
};
