export type EvaluationCategory =
  | "direct"
  | "paraphrase"
  | "multilingual"
  | "irrelevant"
  | "ambiguous";

export interface RetrievalEvaluationCase {
  id: string;
  query: string;
  expectedDocumentId?: string;
  relevantChunks?: Array<{
    chunkIndex: number;
    relevance: 1 | 2 | 3;
  }>;
  /** Temporary compatibility for document-level or unmigrated binary labels. */
  expectedChunkIndexes?: number[];
  category: EvaluationCategory;
}

export interface EvaluationCorpus {
  documentId: string;
}

export function createRetrievalEvaluationDataset(
  corpus: EvaluationCorpus,
): RetrievalEvaluationCase[] {
  return [
    {
      id: "direct-nodejs",
      query: "¿Qué experiencia o conocimientos tiene Milene con Node.js?",
      expectedDocumentId: corpus.documentId,
      relevantChunks: [{ chunkIndex: 3, relevance: 1 }],
      category: "direct",
    },
    {
      id: "direct-api-integrations",
      query: "¿Qué experiencia tiene integrando APIs?",
      expectedDocumentId: corpus.documentId,
      relevantChunks: [1, 3, 8].map((chunkIndex) => ({ chunkIndex, relevance: 1 as const })),
      category: "direct",
    },
    {
      id: "direct-technology-stack",
      query: "¿Cuál es el stack tecnológico principal de Milene?",
      expectedDocumentId: corpus.documentId,
      relevantChunks: [1, 3].map((chunkIndex) => ({ chunkIndex, relevance: 1 as const })),
      category: "direct",
    },
    {
      id: "paraphrase-delivery-cycle",
      query:
        "¿Ha participado en todo el ciclo de entrega de software y soporte en producción?",
      expectedDocumentId: corpus.documentId,
      relevantChunks: [1, 4, 8].map((chunkIndex) => ({ chunkIndex, relevance: 1 as const })),
      category: "paraphrase",
    },
    {
      id: "paraphrase-mentoring",
      query: "Describe su experiencia guiando técnicamente a otros desarrolladores.",
      expectedDocumentId: corpus.documentId,
      relevantChunks: [
        { chunkIndex: 2, relevance: 3 },
        { chunkIndex: 4, relevance: 3 },
        { chunkIndex: 1, relevance: 2 },
        { chunkIndex: 8, relevance: 1 },
      ],
      category: "paraphrase",
    },
    {
      id: "multilingual-english-backend",
      query: "What backend technologies and frameworks has Milene worked with?",
      expectedDocumentId: corpus.documentId,
      relevantChunks: [1, 3].map((chunkIndex) => ({ chunkIndex, relevance: 1 as const })),
      category: "multilingual",
    },
    {
      id: "multilingual-portuguese-apis",
      query:
        "Quais experiências ela tem com integrações de APIs e sistemas governamentais?",
      expectedDocumentId: corpus.documentId,
      relevantChunks: [{ chunkIndex: 8, relevance: 1 }],
      category: "multilingual",
    },
    {
      id: "ambiguous-tools",
      query: "¿Qué herramientas utiliza?",
      expectedDocumentId: corpus.documentId,
      relevantChunks: [3, 4].map((chunkIndex) => ({ chunkIndex, relevance: 1 as const })),
      category: "ambiguous",
    },
    {
      id: "ambiguous-career-summary",
      query: "Resume la experiencia profesional descrita.",
      expectedDocumentId: corpus.documentId,
      category: "ambiguous",
    },
    {
      id: "irrelevant-coral-reefs",
      query: "¿Cómo afecta la acidificación del océano a los arrecifes de coral?",
      category: "irrelevant",
    },
    {
      id: "irrelevant-sourdough",
      query: "¿Cuál es la mejor temperatura para fermentar pan de masa madre?",
      category: "irrelevant",
    },
    {
      id: "irrelevant-astronomy",
      query: "Explain how astronomers measure the distance to nearby stars.",
      category: "irrelevant",
    },
  ];
}
