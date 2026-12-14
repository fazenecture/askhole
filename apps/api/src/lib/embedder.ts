import type { FeatureExtractionPipeline } from '@huggingface/transformers';

/**
 * Small open model that runs in our own process. Vectors are 384 wide, matching fact_phrasings.embedding.
 * Changing the model makes every stored vector stale, learned phrasings included, and means
 * recalibrating the thresholds in classifier.helper.ts.
 */
export const EMBEDDING_MODEL = 'Xenova/bge-small-en-v1.5';

export interface IEmbedReqObj {
  text: string;
}

let loading: Promise<FeatureExtractionPipeline> | null = null;
let ready: FeatureExtractionPipeline | null = null;

/**
 * Loads the model once per process. The library is imported here, not at the top of the file,
 * so a cold server can answer requests before its native engine has loaded.
 */
const getExtractor = (): Promise<FeatureExtractionPipeline> => {
  loading ??= (async () => {
    const started = Date.now();
    const { env, pipeline } = await import('@huggingface/transformers');
    // On Vercel only /tmp is writable, so the model is downloaded there once per instance.
    if (process.env.VERCEL) env.cacheDir = '/tmp/hf-cache';
    const extractor = await pipeline('feature-extraction', EMBEDDING_MODEL, { dtype: 'q8' });
    ready = extractor;
    console.log(`embedder ready in ${Date.now() - started}ms`);
    return extractor;
  })().catch((err: unknown) => {
    loading = null;
    console.error('embedder failed to load', err);
    throw err;
  });
  return loading;
};

/** Starts loading the model in the background, so it's usually ready by a player's second question. */
export const warmEmbedder = (): void => {
  getExtractor().catch(() => undefined);
};

const run = async ({ extractor, text }: { extractor: FeatureExtractionPipeline; text: string }): Promise<number[]> => {
  const output = await extractor(text, { pooling: 'cls', normalize: true });
  return Array.from(output.data as Float32Array);
};

/** Returns a unit length vector, waiting for the model if needed. Pass normalised text. For scripts and the case loader. */
export const embed = async ({ text }: IEmbedReqObj): Promise<number[]> => run({ extractor: await getExtractor(), text });

/**
 * Returns a vector only if the model is already loaded; otherwise starts loading it and returns null,
 * so a player never waits for the model. The caller falls through to the next tier.
 */
export const embedIfReady = async ({ text }: IEmbedReqObj): Promise<number[] | null> => {
  if (!ready) {
    warmEmbedder();
    return null;
  }
  return run({ extractor: ready, text });
};
