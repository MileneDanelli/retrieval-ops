"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { listDocuments } from "@/lib/api/documents";
import type { DocumentRecord } from "@/lib/api/types";

export function useDocuments() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const request = useRef<AbortController | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const refresh = useCallback(async function load() {
    window.clearTimeout(timer.current);
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;

    try {
      const result = await listDocuments(signal);
      if (signal.aborted) return;
      setDocuments(result);
      setError(undefined);
      if (result.some(isProcessing)) {
        timer.current = window.setTimeout(load, 3_000);
      }
    } catch (cause) {
      if (signal.aborted) return;
      setError(cause instanceof Error ? cause.message : "Documents could not be loaded.");
      timer.current = window.setTimeout(load, 10_000);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    timer.current = window.setTimeout(refresh, 0);
    return () => {
      window.clearTimeout(timer.current);
      request.current?.abort();
    };
  }, [refresh]);

  function handleUploaded(document: DocumentRecord) {
    setDocuments((current) => [
      document,
      ...current.filter(({ id }) => id !== document.id),
    ]);
    void refresh();
  }

  return { documents, loading, error, refresh, handleUploaded, processing: documents.some(isProcessing) };
}

function isProcessing({ status }: DocumentRecord) {
  return status === "PENDING" || status === "PROCESSING";
}
