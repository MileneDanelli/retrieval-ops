import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

import type {
  FileStorage,
  StoreFileInput,
  StoredFile,
} from "./file-storage";

const DOCUMENTS_STORAGE_PREFIX = "documents";
const DEFAULT_STORAGE_ROOT = resolve(process.cwd(), "storage");

const allowedExtensionsByMimeType: Record<string, ReadonlySet<string>> = {
  "application/pdf": new Set([".pdf"]),
  "text/plain": new Set([".txt"]),
  "text/markdown": new Set([".md", ".markdown"]),
};

function getSafeExtension(originalName: string, mimeType: string): string {
  const extension = extname(originalName).toLowerCase();

  return allowedExtensionsByMimeType[mimeType]?.has(extension)
    ? extension
    : "";
}

export class LocalFileStorage implements FileStorage {
  private readonly storageRoot: string;

  constructor(storageRoot = DEFAULT_STORAGE_ROOT) {
    this.storageRoot = resolve(storageRoot);
  }

  async store(input: StoreFileInput): Promise<StoredFile> {
    const extension = getSafeExtension(input.originalName, input.mimeType);
    const storageKey = `${DOCUMENTS_STORAGE_PREFIX}/${randomUUID()}${extension}`;
    const destination = this.resolveStorageKey(storageKey);

    await mkdir(resolve(this.storageRoot, DOCUMENTS_STORAGE_PREFIX), {
      recursive: true,
    });
    await writeFile(destination, input.data, { flag: "wx" });

    return { storageKey };
  }

  async remove(storageKey: string): Promise<void> {
    await unlink(this.resolveStorageKey(storageKey));
  }

  async read(storageKey: string): Promise<Uint8Array> {
    return readFile(this.resolveStorageKey(storageKey));
  }

  private resolveStorageKey(storageKey: string): string {
    const path = resolve(this.storageRoot, storageKey);
    const rootPrefix = `${this.storageRoot}${sep}`;

    if (!path.startsWith(rootPrefix)) {
      throw new Error("Invalid storage key");
    }

    return path;
  }
}

export const localFileStorage = new LocalFileStorage(process.env.LOCAL_STORAGE_ROOT || undefined);
