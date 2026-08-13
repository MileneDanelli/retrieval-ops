const DEFAULT_MAX_UPLOAD_SIZE_MB = 10;

function readMaxUploadSizeMb(): number {
  const value = process.env.MAX_UPLOAD_SIZE_MB;

  if (value === undefined || value === "") {
    return DEFAULT_MAX_UPLOAD_SIZE_MB;
  }

  const size = Number(value);

  if (!Number.isFinite(size) || size <= 0) {
    throw new Error("MAX_UPLOAD_SIZE_MB must be a positive number");
  }

  return size;
}

export const maxUploadSizeMb = readMaxUploadSizeMb();
export const maxUploadSizeBytes = Math.floor(
  maxUploadSizeMb * 1024 * 1024,
);
