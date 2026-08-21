export type GenerationProviderErrorCode =
  | "http"
  | "invalid_response"
  | "network"
  | "rate_limited"
  | "timeout"
  | "upstream";

export class GenerationProviderError extends Error {
  readonly name = "GenerationProviderError";

  constructor(
    message: string,
    readonly code: GenerationProviderErrorCode,
    readonly transient: boolean,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
