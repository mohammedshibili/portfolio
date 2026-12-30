import Groq from 'groq-sdk';

export interface ChatTurnMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface StreamGroqOptions {
  apiKey: string;
  model: string;
  systemPrompt: string;
  messages: ChatTurnMessage[];
  maxCompletionTokens?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
}

export type GroqFailureReason = 'unconfigured' | 'auth_error' | 'rate_limit' | 'timeout' | 'unavailable';

export class GroqStreamError extends Error {
  readonly reason: GroqFailureReason;
  constructor(reason: GroqFailureReason, message: string) {
    super(message);
    this.reason = reason;
  }
}

/**
 * Server-only Groq SDK streaming invocation using `openai/gpt-oss-120b`.
 * Streams only the final answer content tokens (strips reasoning output).
 */
export async function streamGroqResponse(opts: StreamGroqOptions): Promise<void> {
  if (!opts.apiKey || !opts.apiKey.trim()) {
    throw new GroqStreamError('unconfigured', 'Missing GROQ_API_KEY');
  }

  const timeoutMs = opts.timeoutMs ?? 25_000;
  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort('timeout'), timeoutMs);

  const onExternalAbort = () => timeoutController.abort('client_abort');
  if (opts.signal) {
    if (opts.signal.aborted) {
      clearTimeout(timeoutId);
      throw new GroqStreamError('unavailable', 'Request aborted');
    }
    opts.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const client = new Groq({ apiKey: opts.apiKey.trim(), timeout: timeoutMs });
    const stream = await client.chat.completions.create(
      {
        model: opts.model || 'openai/gpt-oss-120b',
        messages: [
          { role: 'system', content: opts.systemPrompt },
          ...opts.messages,
        ],
        stream: true,
        reasoning_effort: 'low',
        include_reasoning: false,
        max_completion_tokens: opts.maxCompletionTokens ?? 780,
        temperature: 0.35,
      },
      { signal: timeoutController.signal }
    );

    for await (const part of stream) {
      if (timeoutController.signal.aborted) break;
      const content = part.choices?.[0]?.delta?.content;
      if (typeof content === 'string' && content.length > 0) {
        opts.onDelta(content);
      }
    }
  } catch (err: unknown) {
    if (opts.signal?.aborted) {
      return;
    }
    if (timeoutController.signal.aborted && timeoutController.signal.reason === 'timeout') {
      throw new GroqStreamError('timeout', 'Groq request timed out');
    }
    const status = (err as { status?: number })?.status;
    if (status === 401 || status === 403) {
      throw new GroqStreamError('auth_error', 'Groq authentication error');
    }
    if (status === 429) {
      throw new GroqStreamError('rate_limit', 'Groq rate limit exceeded');
    }
    throw new GroqStreamError('unavailable', 'Groq service unavailable');
  } finally {
    clearTimeout(timeoutId);
    opts.signal?.removeEventListener('abort', onExternalAbort);
  }
}
