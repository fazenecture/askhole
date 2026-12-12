export interface INormaliseTextReqObj {
  text: string;
}

/** Lower case, no punctuation, single spaces. Shared by the cache key, the rules and the embedder. */
export const normaliseText = ({ text }: INormaliseTextReqObj): string =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
