export type StoreFileInput = {
  data: Uint8Array;
  mimeType: string;
  originalName: string;
};

export type StoredFile = {
  storageKey: string;
};

export interface FileStorage {
  store(input: StoreFileInput): Promise<StoredFile>;
  read(storageKey: string): Promise<Uint8Array>;
  remove(storageKey: string): Promise<void>;
}
