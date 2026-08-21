import { OpenRouterGenerationProvider } from "@/infrastructure/generation";
import { GenerationService } from "@/modules/generation";
import { createRetrievalService } from "@/modules/retrieval";
import { getGenerationConfig } from "@/shared/config/generation";
import { getRagConfig } from "@/shared/config/rag";
import { getRerankingConfig } from "@/shared/config/reranking";

import { AnswerService, type AnswerLogger } from "./answer.service";
import { ContextBuilder } from "./context-builder";

export function createAnswerService(
  logger: AnswerLogger = console,
): AnswerService {
  const generationConfig = getGenerationConfig();
  const ragConfig = getRagConfig();
  const rerankingConfig = getRerankingConfig();
  const retrieval = createRetrievalService(logger, {
    rerankingEnabled: rerankingConfig.enabled,
  });
  const generation = new GenerationService(
    new OpenRouterGenerationProvider(generationConfig),
  );
  const contextBuilder = new ContextBuilder({
    maxChunks: ragConfig.maxContextChunks,
    maxCharacters: ragConfig.maxContextChars,
  });

  return new AnswerService(
    retrieval,
    generation,
    contextBuilder,
    logger,
  );
}

export const answerService = createAnswerService();
