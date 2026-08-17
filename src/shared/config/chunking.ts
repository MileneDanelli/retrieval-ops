const DEFAULT_CHUNK_SIZE = 500;
const DEFAULT_CHUNK_OVERLAP = 100;

function readNonNegativeInteger(name: string, fallback: number): number {
  const value = process.env[name];

  if (value === undefined || value === "") {
    return fallback;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${name} must be a non-negative integer`);
  }

  return parsed;
}

export const chunkSize = readNonNegativeInteger(
  "CHUNK_SIZE",
  DEFAULT_CHUNK_SIZE,
);
export const chunkOverlap = readNonNegativeInteger(
  "CHUNK_OVERLAP",
  DEFAULT_CHUNK_OVERLAP,
);

if (chunkSize === 0) {
  throw new Error("CHUNK_SIZE must be greater than zero");
}

if (chunkOverlap >= chunkSize) {
  throw new Error("CHUNK_OVERLAP must be smaller than CHUNK_SIZE");
}
