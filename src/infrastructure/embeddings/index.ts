export {
  OpenRouterEmbeddingProvider,
  type OpenRouterEmbeddingProviderOptions,
} from "./openrouter-embedding-provider";

import { getEmbeddingConfig, LOCAL_E5_MODEL } from "@/shared/config/embeddings";
import { LocalE5Provider } from "./local-e5-provider";
import { OpenRouterEmbeddingProvider } from "./openrouter-embedding-provider";

export function createEmbeddingProvider() {
  const config = getEmbeddingConfig();
  return config.model === LOCAL_E5_MODEL
    ? new LocalE5Provider(config.batchSize)
    : new OpenRouterEmbeddingProvider(config);
}
