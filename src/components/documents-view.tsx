"use client";

import { useRef, useState } from "react";
import { deleteDocument } from "@/lib/api/documents";
import type { DocumentRecord } from "@/lib/api/types";
import { useDocuments } from "./use-documents";
import {
  formatDocumentDate,
  formatFileSize,
} from "@/lib/api/presentation";

import { StatusBadge } from "./status-badge";
import { UploadForm } from "./upload-form";

export function DocumentsView() {
  const { documents, loading, error, processing, refresh, handleUploaded } = useDocuments();

  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<DocumentRecord>();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();

  async function confirmDelete() {
    if (!selected || deleting) return;
    setDeleting(true);
    setDeleteError(undefined);
    try {
      await deleteDocument(selected.id);
      dialog.current?.close();
      await refresh();
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : "Could not delete the file.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="page-heading">
        <div>
          <span className="eyebrow">Knowledge base</span>
          <h1>Documents</h1>
          <p>Upload source material and monitor its path into the retrieval index.</p>
        </div>
        <div className="summary-chip">
          <span>{documents.filter(({ status }) => status === "INDEXED").length}</span>
          indexed
        </div>
      </section>

      <UploadForm onUploaded={handleUploaded} />

      <section className="panel" aria-labelledby="document-library-title">
        <div className="panel-header">
          <div>
            <h2 id="document-library-title">Document library</h2>
            <p>{error ? "Retrying automatically…" : loading ? "Checking for updates…" : processing ? "Refreshing active documents every few seconds." : "All documents are up to date."}</p>
          </div>
          <button className="button button-secondary" type="button" onClick={() => void refresh()} disabled={loading}>
            <RefreshIcon /> Refresh
          </button>
        </div>

        {error ? (
          <div className="state-message state-error" role="alert">
            <strong>Couldn’t load documents</strong>
            <span>{error}</span>
          </div>
        ) : loading ? (
          <div className="state-message" aria-live="polite">
            <span className="spinner spinner-dark" aria-hidden="true" />
            Loading documents…
          </div>
        ) : documents.length === 0 ? (
          <div className="empty-state">
            <FileIcon />
            <h3>No documents yet</h3>
            <p>Upload your first document to start asking grounded questions.</p>
          </div>
        ) : (
          <div className="document-table-wrap">
            <table className="document-table">
              <thead>
                <tr>
                  <th scope="col">Document</th>
                  <th scope="col">Type</th>
                  <th scope="col">Size</th>
                  <th scope="col">Status</th>
                  <th scope="col">Created</th>
                  <th scope="col" className="document-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((document) => (
                  <tr key={document.id}>
                    <td>
                      <div className="document-name">
                        <span className="file-icon-small"><FileIcon /></span>
                        <span title={document.name}>{document.name}</span>
                      </div>
                      {document.status === "FAILED" && (
                        <p className="document-failure">
                          {document.failureReason || "No failure details were recorded. Check the ingestion worker logs."}
                        </p>
                      )}
                    </td>
                    <td><span className="muted-value">{mimeLabel(document.mimeType)}</span></td>
                    <td><span className="tabular-value">{formatFileSize(document.size)}</span></td>
                    <td><StatusBadge status={document.status} /></td>
                    <td><span className="muted-value">{formatDocumentDate(document.createdAt)}</span></td>
                    <td className="document-actions">
                      <button
                        type="button"
                        className="button delete-action"
                        aria-label={`Delete ${document.name}`}
                        disabled={deleting || document.status === "PROCESSING" || document.status === "PENDING"}
                        onClick={() => {
                          setSelected(document);
                          setDeleteError(undefined);
                          dialog.current?.showModal();
                        }}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
                        </svg>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <dialog ref={dialog} className="delete-dialog" aria-labelledby="delete-title"
        aria-describedby="delete-description" onCancel={(event) => {
          if (deleting) event.preventDefault();
        }}>
        <h2 id="delete-title">Delete document?</h2>
        <p id="delete-description">
          This permanently removes <strong>{selected?.name}</strong> and its indexed passages.
          This action cannot be undone.
        </p>
        {deleteError && <p role="alert">{deleteError}</p>}
        <footer>
          <button type="button" className="button button-secondary" disabled={deleting}
            onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" className="button delete-confirm" disabled={deleting}
            onClick={confirmDelete}>{deleting ? "Deleting…" : "Delete document"}</button>
        </footer>
      </dialog>
    </div>
  );
}

function mimeLabel(mimeType: string): string {
  if (mimeType === "application/pdf") return "PDF";
  if (mimeType === "text/markdown") return "Markdown";
  if (mimeType === "text/plain") return "Plain text";
  return mimeType;
}

function RefreshIcon() {
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15.5 6.5V3m0 3.5H12M4.7 7a6 6 0 0 1 10.2-1.5M4.5 13.5V17m0-3.5H8m7.3-.5A6 6 0 0 1 5.1 14.5" /></svg>;
}

function FileIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l4 4v14H7V3Zm7 0v5h5M10 13h5m-5 4h5" /></svg>;
}
