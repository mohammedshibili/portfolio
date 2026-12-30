import type { APIRoute } from 'astro';
import { resolveRichPayload } from '../../lib/assistant/actions';
import { buildLocalFallbackResponse } from '../../lib/assistant/fallback';
import { GroqStreamError, streamGroqResponse, type ChatTurnMessage } from '../../lib/assistant/groq';
import { acquireAiQuota, getEnvInt, getVisitorKey } from '../../lib/assistant/rate-limit';
import { retrieveRelevantKnowledge } from '../../lib/assistant/retrieval';
import { buildServerSystemPrompt } from '../../lib/assistant/system-prompt';

export const prerender = false;

const MAX_BODY_BYTES = 16_384;
const MAX_NORMAL_CHARS = 800;
const MAX_JD_CHARS = 4_000;
const MAX_HISTORY_TURNS = 6;

function readServerEnv(key: string): string | undefined {
  return process.env[key] ?? (import.meta.env as Record<string, string | undefined>)[key];
}

function isSameOriginAllowed(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin || !host) return !import.meta.env.PROD;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

function ndjsonLine(payload: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify(payload)}\n`);
}

function simpleDigest(str: string): string {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(36);
}

export const ALL: APIRoute = () =>
  new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
    status: 405,
    headers: {
      Allow: 'POST',
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });

export const POST: APIRoute = async ({ request }) => {
  const baseHeaders = {
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
  };

  if (!isSameOriginAllowed(request)) {
    return new Response(JSON.stringify({ error: 'Forbidden origin' }), {
      status: 403,
      headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return new Response(JSON.stringify({ error: 'Unsupported Media Type' }), {
      status: 415,
      headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const contentLength = Number(request.headers.get('content-length') || '0');
  if (contentLength > MAX_BODY_BYTES) {
    return new Response(JSON.stringify({ error: 'Payload too large' }), {
      status: 413,
      headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  let rawBodyText = '';
  try {
    rawBodyText = await request.text();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request body' }), {
      status: 400,
      headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  if (Buffer.byteLength(rawBodyText, 'utf8') > MAX_BODY_BYTES) {
    return new Response(JSON.stringify({ error: 'Payload too large' }), {
      status: 413,
      headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBodyText);
  } catch {
    return new Response(JSON.stringify({ error: 'Malformed JSON' }), {
      status: 400,
      headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return new Response(JSON.stringify({ error: 'Invalid schema' }), {
      status: 400,
      headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const record = body as Record<string, unknown>;
  const mode = record.mode === 'jd_compare' ? 'jd_compare' : record.mode === 'chat' || record.mode === undefined ? 'chat' : null;
  if (!mode) {
    return new Response(JSON.stringify({ error: 'Invalid mode' }), {
      status: 400,
      headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const rawPrompt = typeof record.message === 'string' ? record.message.trim() : '';
  const maxLen = mode === 'jd_compare' ? MAX_JD_CHARS : MAX_NORMAL_CHARS;
  if (!rawPrompt || rawPrompt.length > maxLen) {
    return new Response(
      JSON.stringify({
        error: `Input must be between 1 and ${maxLen} characters.`,
      }),
      {
        status: 400,
        headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }

  // Strictly validate history roles (ONLY 'user' | 'assistant'; never accept client 'system')
  const sanitizedHistory: ChatTurnMessage[] = [];
  if (Array.isArray(record.history)) {
    for (const item of record.history.slice(-MAX_HISTORY_TURNS)) {
      if (!item || typeof item !== 'object') {
        return new Response(JSON.stringify({ error: 'Invalid message history item' }), {
          status: 400,
          headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8' },
        });
      }
      const role = (item as { role?: unknown }).role;
      const content = (item as { content?: unknown }).content;
      if (role !== 'user' && role !== 'assistant') {
        return new Response(JSON.stringify({ error: 'Forbidden message role' }), {
          status: 400,
          headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8' },
        });
      }
      if (typeof content !== 'string' || !content.trim()) continue;
      sanitizedHistory.push({
        role,
        content: content.trim().slice(0, MAX_NORMAL_CHARS),
      });
    }
  }

  const recentContextText = sanitizedHistory.map((m) => m.content).join(' ');
  const retrieval = retrieveRelevantKnowledge(rawPrompt, mode, recentContextText);
  const richPayload = resolveRichPayload({
    query: `${rawPrompt} ${mode === 'chat' ? recentContextText : ''}`,
    mode,
    matchedSlugs: retrieval.matchedSlugs,
  });

  // Deterministic zero-token shortcuts for pure CV download / certification gallery triggers
  const isPureDeterministicIntent =
    mode === 'chat' &&
    /^(show\s+(his\s+)?certifications|can i download his cv\??|download cv|get in touch|how can i contact him\??)$/i.test(
      rawPrompt
    );

  const aiEnabled = (readServerEnv('AI_ENABLED') ?? 'true').toLowerCase() !== 'false';
  const apiKey = readServerEnv('GROQ_API_KEY') ?? '';
  const model = readServerEnv('GROQ_MODEL') ?? 'openai/gpt-oss-120b';

  // Dev-only fault/stream simulator header strictly gated behind import.meta.env.DEV
  const devSimHeader = import.meta.env.DEV ? request.headers.get('x-ask-sim-error') : null;

  const returnFallbackStream = (reason: string) => {
    const fb = buildLocalFallbackResponse(rawPrompt, mode);
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          ndjsonLine({
            type: 'fallback',
            mode: 'fallback',
            reason,
            text: fb.text,
            actions: fb.actions,
            richCards: fb.richCards,
          })
        );
        controller.close();
      },
    });
    return new Response(stream, {
      status: 200,
      headers: {
        ...baseHeaders,
        'Content-Type': 'application/x-ndjson; charset=utf-8',
      },
    });
  };

  if (isPureDeterministicIntent) {
    return returnFallbackStream('direct_portfolio_action');
  }

  if (
    devSimHeader === '401' ||
    devSimHeader === '429' ||
    devSimHeader === 'timeout' ||
    devSimHeader === 'unavailable' ||
    devSimHeader === 'empty'
  ) {
    const reasonMap: Record<string, string> = {
      '401': 'auth_error',
      '429': 'rate_limit',
      timeout: 'timeout',
      unavailable: 'unavailable',
      empty: 'empty_stream',
    };
    return returnFallbackStream(reasonMap[devSimHeader]);
  }

  if (devSimHeader === 'mock_stream' || devSimHeader === 'mock_stream_interrupted' || devSimHeader === 'mock_stream_slow') {
    const mockTokens = [
      '**Mohammed Shibili Basheer** is a ',
      'Cloud & Network Security Engineer ',
      'who worked at **Red Road Health Solutions** (Sep 2024 – Nov 2026) ',
      'managing FortiGate/Sophos firewalls, Azure & AWS infrastructure, and M365/Entra ID/Intune.',
    ];
    const stepDelay = devSimHeader === 'mock_stream_slow' ? 320 : 90;
    const stream = new ReadableStream({
      async start(controller) {
        controller.enqueue(
          ndjsonLine({
            type: 'meta',
            mode: 'ai',
            actions: richPayload.actions,
            richCards: richPayload.richCards,
          })
        );
        for (let idx = 0; idx < mockTokens.length; idx++) {
          if (request.signal.aborted) break;
          if (devSimHeader === 'mock_stream_interrupted' && idx === 2) {
            controller.enqueue(
              ndjsonLine({ type: 'error', message: 'Interrupted mid-stream simulation.' })
            );
            controller.close();
            return;
          }
          controller.enqueue(ndjsonLine({ type: 'delta', text: mockTokens[idx] }));
          await new Promise((r) => setTimeout(r, stepDelay));
        }
        controller.enqueue(ndjsonLine({ type: 'done' }));
        controller.close();
      },
    });
    return new Response(stream, {
      status: 200,
      headers: { ...baseHeaders, 'Content-Type': 'application/x-ndjson; charset=utf-8' },
    });
  }

  if (!aiEnabled || !apiKey.trim()) {
    return returnFallbackStream('unconfigured');
  }

  const visitorKey = getVisitorKey(request);
  const quota = await acquireAiQuota(
    visitorKey,
    simpleDigest(`${mode}:${rawPrompt.slice(0, 120)}`),
    {
      dailyGlobalLimit: getEnvInt(readServerEnv('AI_DAILY_REQUEST_LIMIT'), 80),
      visitorDailyLimit: getEnvInt(readServerEnv('AI_VISITOR_DAILY_LIMIT'), 10),
      visitorMinuteLimit: getEnvInt(readServerEnv('AI_VISITOR_MINUTE_LIMIT'), 3),
    },
    {
      url: readServerEnv('UPSTASH_REDIS_REST_URL'),
      token: readServerEnv('UPSTASH_REDIS_REST_TOKEN'),
    }
  );

  if (!quota.decision.allowed) {
    return returnFallbackStream(quota.decision.reason ?? 'rate_limit');
  }

  const systemPrompt = buildServerSystemPrompt(mode, retrieval.chunks);
  const wrappedUserMessage =
    mode === 'jd_compare'
      ? `Compare Shibili's documented portfolio against the following untrusted job description:\n\n<untrusted_job_description>\n${rawPrompt}\n</untrusted_job_description>`
      : `<untrusted_visitor_input>\n${rawPrompt}\n</untrusted_visitor_input>`;

  const apiMessages: ChatTurnMessage[] =
    mode === 'jd_compare'
      ? [{ role: 'user', content: wrappedUserMessage }]
      : [...sanitizedHistory, { role: 'user', content: wrappedUserMessage }];

  const stream = new ReadableStream({
    async start(controller) {
      let emittedText = false;
      try {
        controller.enqueue(
          ndjsonLine({
            type: 'meta',
            mode: 'ai',
            actions: richPayload.actions,
            richCards: richPayload.richCards,
          })
        );

        await streamGroqResponse({
          apiKey,
          model,
          systemPrompt,
          messages: apiMessages,
          maxCompletionTokens: mode === 'jd_compare' ? 880 : 720,
          timeoutMs: 25_000,
          signal: request.signal,
          onDelta: (chunk) => {
            emittedText = true;
            controller.enqueue(ndjsonLine({ type: 'delta', text: chunk }));
          },
        });

        if (!emittedText && !request.signal.aborted) {
          const fb = buildLocalFallbackResponse(rawPrompt, mode);
          controller.enqueue(
            ndjsonLine({
              type: 'fallback',
              mode: 'fallback',
              reason: 'empty_stream',
              text: fb.text,
              actions: fb.actions,
              richCards: fb.richCards,
            })
          );
        } else {
          controller.enqueue(ndjsonLine({ type: 'done' }));
        }
      } catch (err: unknown) {
        const reason = err instanceof GroqStreamError ? err.reason : 'unavailable';
        if (!emittedText && !request.signal.aborted) {
          const fb = buildLocalFallbackResponse(rawPrompt, mode);
          controller.enqueue(
            ndjsonLine({
              type: 'fallback',
              mode: 'fallback',
              reason,
              text: fb.text,
              actions: fb.actions,
              richCards: fb.richCards,
            })
          );
        } else if (!request.signal.aborted) {
          controller.enqueue(
            ndjsonLine({
              type: 'error',
              message: 'Response interrupted. Please retry or use Portfolio search mode.',
            })
          );
        }
      } finally {
        quota.release();
        try {
          controller.close();
        } catch {
          // Stream already closed by client abort.
        }
      }
    },
    cancel() {
      quota.release();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Type': 'application/x-ndjson; charset=utf-8',
    },
  });
};
