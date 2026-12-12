import { env, pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';

// On Vercel only /tmp is writable, so the model is downloaded there once per instance.
if (process.env.VERCEL) env.cacheDir = '/tmp/hf-cache';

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

const getExtractor = (): Promise<FeatureExtractionPipeline> => {
  loading ??= pipeline('feature-extraction', EMBEDDING_MODEL, { dtype: 'q8' }).catch((err: unknown) => {
    loading = null;
    throw err;
  });
  return loading;
};

/** Returns a unit length vector. Pass normalised text so stored and live vectors are comparable. */
export const embed = async ({ text }: IEmbedReqObj): Promise<number[]> => {
  const extractor = await getExtractor();
  const output = await extractor(text, { pooling: 'cls', normalize: true });
  return Array.from(output.data as Float32Array);
};
