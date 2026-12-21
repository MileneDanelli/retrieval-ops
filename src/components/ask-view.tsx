"use client";

import { useState } from "react";

import { askQuestion } from "@/lib/api/answers";
import { useDocuments } from "./use-documents";
import type { AnswerResponse } from "@/lib/api/types";

import { AnswerResult } from "./answer-result";

export function AskView() {
  const { documents, loading: documentsLoading, error: documentsError, processing } = useDocuments();
  const [documentId, setDocumentId] = useState("");
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<AnswerResponse>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  const indexedDocuments = documents.filter(({ status }) => status === "INDEXED");
  const unavailable = documentsLoading || !!documentsError || !indexedDocuments.length ||
    (!!documentId && !indexedDocuments.some(({ id }) => id === documentId));

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedQuery = query.trim();
    if (!normalizedQuery || submitting || unavailable) return;

    setSubmitting(true);
    setError(undefined);
    setAnswer(undefined);
    try {
      setAnswer(
        await askQuestion({
          query: normalizedQuery,
          ...(documentId ? { documentId } : {}),
        }),
      );
    } catch (answerError) {
      setError(
        answerError instanceof Error
          ? answerError.message
          : "The answer could not be generated.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-stack ask-page">
      <section className="page-heading">
        <div>
          <span className="eyebrow">Grounded retrieval</span>
          <h1>Ask your documents</h1>
          <p>Get concise answers supported by evidence from your indexed knowledge base.</p>
        </div>
      </section>

      <form className="question-card" onSubmit={handleSubmit}>
        <div className="field-group">
          <label htmlFor="document-scope">Search scope</label>
          <select
            id="document-scope"
            value={documentId}
            disabled={documentsLoading || submitting}
            onChange={(event) => {
              setDocumentId(event.target.value);
              setAnswer(undefined);
              setError(undefined);
            }}
          >
            <option value="">All indexed documents</option>
            {indexedDocuments.map((document) => (
              <option value={document.id} key={document.id}>{document.name}</option>
            ))}
          </select>
          {documentsError ? <span className="field-hint field-hint-error">{documentsError}</span> : (
            <span className="field-hint">
              {documentsLoading
                ? "Loading indexed documents…"
                : !indexedDocuments.length
                  ? processing ? "Indexing your documents…" : "Upload a document in Documents to start asking questions."
                  : `${indexedDocuments.length} indexed document${indexedDocuments.length === 1 ? "" : "s"} available`}
            </span>
          )}
        </div>

        <div className="field-group">
          <label htmlFor="question">Question</label>
          <textarea
            id="question"
            rows={4}
            maxLength={2_000}
            value={query}
            disabled={submitting}
            placeholder="What does the documentation say about…"
            onChange={(event) => {
              setQuery(event.target.value);
              setAnswer(undefined);
              setError(undefined);
            }}
          />
          <div className="question-footer">
            <span className="field-hint">Answers use indexed context only.</span>
            <button
              className="button button-primary button-ask"
              type="submit"
              disabled={!query.trim() || submitting || unavailable}
            >
              {submitting ? <span className="spinner" aria-hidden="true" /> : null}
              {submitting ? "Generating answer…" : "Ask RetrievalOps"}
            </button>
          </div>
        </div>
      </form>

      {error ? (
        <div className="state-message state-error" role="alert">
          <strong>Couldn’t generate an answer</strong>
          <span>{error}</span>
        </div>
      ) : null}

      {submitting ? (
        <div className="answer-loading" aria-live="polite">
          <span className="answer-loading-icon"><span className="spinner spinner-dark" /></span>
          <div><strong>Finding grounded evidence</strong><span>Retrieving context and composing an answer…</span></div>
        </div>
      ) : null}

      {answer ? <AnswerResult result={answer} documents={documents} /> : null}
    </div>
  );
}
