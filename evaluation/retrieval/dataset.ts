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
      expectedChunkIndexes: [3],
      category: "direct",
    },
    {
      id: "direct-api-integrations",
      query: "¿Qué experiencia tiene integrando APIs?",
      expectedDocumentId: corpus.documentId,
      expectedChunkIndexes: [1, 3, 8],
      category: "direct",
    },
    {
      id: "direct-technology-stack",
      query: "¿Cuál es el stack tecnológico principal de Milene?",
      expectedDocumentId: corpus.documentId,
      expectedChunkIndexes: [1, 3],
      category: "direct",
    },
    {
      id: "paraphrase-delivery-cycle",
      query:
        "¿Ha participado en todo el ciclo de entrega de software y soporte en producción?",
      expectedDocumentId: corpus.documentId,
      expectedChunkIndexes: [1, 4, 8],
      category: "paraphrase",
    },
    {
      id: "paraphrase-mentoring",
      query: "Describe su experiencia guiando técnicamente a otros desarrolladores.",
      expectedDocumentId: corpus.documentId,
      expectedChunkIndexes: [1, 8],
      category: "paraphrase",
    },
    {
      id: "multilingual-english-backend",
      query: "What backend technologies and frameworks has Milene worked with?",
      expectedDocumentId: corpus.documentId,
      expectedChunkIndexes: [1, 3],
      category: "multilingual",
    },
    {
      id: "multilingual-portuguese-apis",
      query:
        "Quais experiências ela tem com integrações de APIs e sistemas governamentais?",
      expectedDocumentId: corpus.documentId,
      expectedChunkIndexes: [8],
      category: "multilingual",
    },
    {
      id: "ambiguous-tools",
      query: "¿Qué herramientas utiliza?",
      expectedDocumentId: corpus.documentId,
      expectedChunkIndexes: [3, 4],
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
