import type { GenerationProvider } from "./generation-provider";
import { GenerationProviderError } from "./generation.errors";
import type {
  GenerationInput,
  GenerationResult,
} from "./generation.types";

export type GenerationRetryOptions = {
  maxAttempts?: number;
  initialBackoffMs?: number;
  sleep?: (milliseconds: number) => Promise<void>;
};

const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_INITIAL_BACKOFF_MS = 250;

export class GenerationService {
  private readonly maxAttempts: number;
  private readonly initialBackoffMs: number;
  private readonly sleep: (milliseconds: number) => Promise<void>;

  constructor(
    private readonly provider: GenerationProvider,
    options: GenerationRetryOptions = {},
  ) {
    this.maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
    this.initialBackoffMs =
      options.initialBackoffMs ?? DEFAULT_INITIAL_BACKOFF_MS;
    this.sleep = options.sleep ?? delay;

    if (!Number.isInteger(this.maxAttempts) || this.maxAttempts <= 0) {
      throw new Error("maxAttempts must be a positive integer");
    }
    if (
      !Number.isInteger(this.initialBackoffMs) ||
      this.initialBackoffMs < 0
    ) {
      throw new Error("initialBackoffMs must be a non-negative integer");
    }
  }

  async generate(input: GenerationInput): Promise<GenerationResult> {
    if (
      !input.systemPrompt.trim() ||
      !input.userPrompt.trim() ||
      !input.context.trim()
    ) {
      throw new Error("Generation input must not be empty");
    }

    for (let attempt = 1; attempt <= this.maxAttempts; attempt += 1) {
      try {
        const result = await this.provider.generate(input);
        const text = result.text.trim();

        if (!text) {
          throw new Error("Generation provider returned an empty answer");
        }

        return { text };
      } catch (error) {
        if (
          !(error instanceof GenerationProviderError) ||
          !error.transient ||
          attempt === this.maxAttempts
        ) {
          throw error;
        }

        await this.sleep(
          this.initialBackoffMs * 2 ** (attempt - 1),
        );
      }
    }

    throw new Error("Generation retry loop exited unexpectedly");
  }
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
