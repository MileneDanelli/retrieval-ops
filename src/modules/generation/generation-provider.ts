import type {
  GenerationInput,
  GenerationResult,
} from "./generation.types";

export interface GenerationProvider {
  generate(input: GenerationInput): Promise<GenerationResult>;
}
