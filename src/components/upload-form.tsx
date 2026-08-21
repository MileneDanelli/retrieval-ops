"use client";

import { useRef, useState } from "react";

import { uploadDocument } from "@/lib/api/documents";
import type { DocumentRecord } from "@/lib/api/types";

type UploadFormProps = {
  onUploaded: (document: DocumentRecord) => void;
};

export function UploadSubmitButton({
  disabled,
  uploading,
}: {
  disabled: boolean;
  uploading: boolean;
}) {
  return (
    <button className="button button-primary" type="submit" disabled={disabled}>
      {uploading ? <span className="spinner" aria-hidden="true" /> : <UploadIcon />}
      {uploading ? "Uploading…" : "Upload document"}
    </button>
  );
}

export function UploadForm({ onUploaded }: UploadFormProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || uploading) return;

    setUploading(true);
    setError(undefined);
    try {
      const document = await uploadDocument(file);
      onUploaded(document);
      setFile(undefined);
      if (inputRef.current) inputRef.current.value = "";
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "The document could not be uploaded.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <form className="upload-card" onSubmit={handleSubmit}>
      <div className="upload-copy">
        <span className="eyebrow">Add knowledge</span>
        <h2>Upload a document</h2>
        <p>PDF, Markdown, or plain text. Processing starts automatically.</p>
      </div>
      <div className="upload-controls">
        <label className="file-picker">
          <span className="file-picker-label">
            {file ? file.name : "Choose a file"}
          </span>
          <span className="file-picker-action">Browse</span>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.md,.markdown,.txt,application/pdf,text/markdown,text/plain"
            disabled={uploading}
            onChange={(event) => {
              setFile(event.target.files?.[0]);
              setError(undefined);
            }}
          />
        </label>
        <UploadSubmitButton disabled={!file || uploading} uploading={uploading} />
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </form>
  );
}

function UploadIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 13V3m0 0L6 7m4-4 4 4M4 12v4h12v-4" />
    </svg>
  );
}
