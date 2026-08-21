import {
  retrievalModeLabel,
  tokenizeAnswer,
} from "@/lib/api/presentation";
import type {
  AnswerResponse,
  DocumentRecord,
} from "@/lib/api/types";

type AnswerResultProps = {
  result: AnswerResponse;
  documents: DocumentRecord[];
};

export function AnswerResult({ result, documents }: AnswerResultProps) {
  const sourceIndexes = new Set(
    result.sources.map(({ citationIndex }) => citationIndex),
  );
  const documentNames = new Map(
    documents.map(({ id, name }) => [id, name]),
  );

  return (
    <section className="answer-stack" aria-live="polite">
      <article className="answer-card">
        <div className="answer-card-header">
          <span className="answer-avatar" aria-hidden="true"><SparkIcon /></span>
          <div>
            <span className="eyebrow">Grounded answer</span>
            <h2>Response</h2>
          </div>
          <span className="retrieval-mode">
            Retrieval: {retrievalModeLabel[result.retrieval.mode]}
          </span>
        </div>
        <p className="answer-copy">
          {tokenizeAnswer(result.answer).map((token, index) => {
            if (token.type === "citation") {
              return sourceIndexes.has(token.citationIndex) ? (
                <a
                  className="citation-link"
                  href={`#source-${token.citationIndex}`}
                  aria-label={`View source ${token.citationIndex}`}
                  key={`${token.value}-${index}`}
                >
                  {token.value}
                </a>
              ) : (
                <span className="citation-label" key={`${token.value}-${index}`}>
                  {token.value}
                </span>
              );
            }
            if (token.type === "strong") {
              return <strong key={`${token.value}-${index}`}>{token.value}</strong>;
            }
            return <span key={`text-${index}`}>{token.value}</span>;
          })}
        </p>
      </article>

      {result.sources.length > 0 ? (
        <section className="sources-section" aria-labelledby="sources-title">
          <div className="sources-heading">
            <h2 id="sources-title">Sources</h2>
            <span>{result.sources.length} referenced</span>
          </div>
          <div className="source-grid">
            {result.sources.map((source) => (
              <article
                className="source-card"
                id={`source-${source.citationIndex}`}
                key={source.citationIndex}
              >
                <div className="source-card-header">
                  <span className="source-index">[{source.citationIndex}]</span>
                  <span className="source-location">
                    Chunk {source.chunkIndex}
                    {source.page === undefined ? "" : ` · Page ${source.page}`}
                  </span>
                </div>
                <h3>{documentNames.get(source.documentId) ?? "Indexed document"}</h3>
                <blockquote>{source.excerpt}</blockquote>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </section>
  );
}

function SparkIcon() {
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m10 2 1.2 4.3L15.5 8l-4.3 1.7L10 14l-1.2-4.3L4.5 8l4.3-1.7L10 2Zm5 10 .6 2.4L18 15l-2.4.6L15 18l-.6-2.4L12 15l2.4-.6L15 12Z" /></svg>;
}
