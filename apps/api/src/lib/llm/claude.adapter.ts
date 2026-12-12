import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import {
  LlmUnavailableError,
  type ILlmAdapter,
  type ILlmChooseReqObj,
  type ILlmChooseResult,
} from './llm.types.js';

export const CLAUDE_MODEL = 'claude-haiku-5-5';

export class ClaudeAdapter implements ILlmAdapter {
  private client: Anthropic | null = null;

  async choose({ system, user, options }: ILlmChooseReqObj): Promise<ILlmChooseResult> {
    const format = zodOutputFormat(z.object({ match: z.enum(options as [string, ...string[]]) }));
    let response;
    try {
      this.client ??= new Anthropic({ timeout: 10_000, maxRetries: 2 });
      response = await this.client.messages.parse({
        model: CLAUDE_MODEL,
        // Leaves room for a little thinking; the answer itself is about ten tokens.
        max_tokens: 1024,
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: user }],
        output_config: { effort: 'low', format },
      });
    } catch (err) {
      throw new LlmUnavailableError('Claude call failed', { cause: err });
    }
    const choice = response.parsed_output?.match;
    if (response.stop_reason !== 'end_turn' || !choice) {
      throw new LlmUnavailableError(`Claude gave no answer (${response.stop_reason})`);
    }
    return {
      choice,
      usage: {
        inputTokens: response.usage.input_tokens,
        cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: response.usage.cache_creation_input_tokens ?? 0,
        outputTokens: response.usage.output_tokens,
      },
    };
  }
}
