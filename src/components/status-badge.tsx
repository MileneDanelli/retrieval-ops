import { documentStatusPresentation } from "@/lib/api/presentation";
import type { DocumentStatus } from "@/lib/api/types";

export function StatusBadge({ status }: { status: DocumentStatus }) {
  const presentation = documentStatusPresentation[status];

  return (
    <span className={`status-badge ${presentation.className}`}>
      <span className="status-dot" aria-hidden="true" />
      {presentation.label}
    </span>
  );
}
