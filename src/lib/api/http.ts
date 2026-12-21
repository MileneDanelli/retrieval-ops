type ErrorResponse = {
  error?: unknown;
  details?: unknown;
};

export class ApiError extends Error {
  readonly name = "ApiError";

  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function requestData<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(input, init);
  } catch {
    throw new ApiError(
      "Unable to reach RetrievalOps. Check your connection and try again.",
      0,
    );
  }

  let body: unknown;

  try {
    body = await response.json();
  } catch {
    throw new ApiError("The server returned an invalid response.", response.status);
  }

  if (!response.ok) {
    const errorBody = (body ?? {}) as ErrorResponse;
    const detail = firstDetail(errorBody.details);
    const message =
      detail ??
      (typeof errorBody.error === "string" ? errorBody.error : undefined) ??
      "The request could not be completed.";
    throw new ApiError(message, response.status);
  }

  if (!isDataEnvelope(body)) {
    throw new ApiError("The server returned an invalid response.", response.status);
  }

  return body.data as T;
}

function isDataEnvelope(value: unknown): value is { data: unknown } {
  return typeof value === "object" && value !== null && "data" in value;
}

function firstDetail(details: unknown): string | undefined {
  if (!Array.isArray(details) || details.length === 0) return undefined;
  const first = details[0];
  if (typeof first === "string") return first;
  if (
    typeof first === "object" &&
    first !== null &&
    "message" in first &&
    typeof first.message === "string"
  ) {
    return first.message;
  }
  return undefined;
}
