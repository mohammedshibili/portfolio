import { getPortfolioKnowledge, type KnowledgeChunk } from './knowledge';

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'is', 'are', 'was', 'were', 'do', 'does', 'did',
  'have', 'has', 'had', 'about', 'for', 'of', 'on', 'in', 'to', 'with', 'can',
  'you', 'your', 'me', 'him', 'his', 'he', 'they', 'this', 'that', 'what', 'how',
  'tell', 'show', 'explain', 'give', 'please', 'any', 'worked', 'work',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9./+\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export interface RetrievalResult {
  chunks: KnowledgeChunk[];
  matchedSlugs: string[];
  topScore: number;
}

/**
 * Lightweight local keyword & synonym retriever optimized for Groq token efficiency.
 * Returns only the top relevant portfolio sections instead of sending the full repository.
 */
export function retrieveRelevantKnowledge(
  query: string,
  mode: 'chat' | 'jd_compare',
  recentContextText = ''
): RetrievalResult {
  const all = getPortfolioKnowledge();
  const normalizedQuery = query.toLowerCase();
  const terms = tokenize(`${query} ${recentContextText}`);

  const isSummaryQuery = /\b(who is|summarize|summary|background|overview|profile|introduce|employment history|career progression)\b/.test(
    normalizedQuery
  );
  const isCareerQuery = /\b(career|progression|timeline|history|employment|internships?|interns?|trainee|early career|python|data processing|algorithms?|data structures?|wahy|emigo|red road)\b/.test(
    normalizedQuery
  );
  const isJd = mode === 'jd_compare';

  const scored = all.map((chunk) => {
    let score = 0;
    const bodyLower = `${chunk.title} ${chunk.content}`.toLowerCase();

    // Exact phrase & keyword hits
    for (const kw of chunk.keywords) {
      if (normalizedQuery.includes(kw)) {
        score += 22;
      } else if (kw.length >= 3 && terms.some((t) => kw.includes(t) || t.includes(kw))) {
        score += 10;
      }
    }

    for (const term of terms) {
      if (bodyLower.includes(term)) {
        score += term.length >= 4 ? 6 : 3;
      }
    }

    // Intent boosts for concise answers
    if (isSummaryQuery || isJd) {
      if (chunk.section === 'profile' || chunk.section === 'experience' || chunk.section === 'certification') {
        score += 16;
      }
      if (isJd && (chunk.section === 'skills' || chunk.section === 'project')) {
        score += 10;
      }
    }

    if (isCareerQuery && chunk.section === 'experience') {
      score += 24;
    }

    if (/\b(deploy|deployed|production)\b/.test(normalizedQuery) && chunk.section === 'research') {
      score += 18;
    }

    if (/\b(cert|ccna|az-?104|md-?102)\b/.test(normalizedQuery) && chunk.section === 'certification') {
      score += 32;
    }

    if (/\b(cv|resume|contact|email|linkedin|github|whatsapp)\b/.test(normalizedQuery) && chunk.section === 'contact') {
      score += 34;
    }

    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const maxItems = isJd ? 8 : 5;
  const minScore = isJd ? 8 : 6;
  let selected = scored.filter((s) => s.score >= minScore).slice(0, maxItems).map((s) => s.chunk);

  if (selected.length === 0) {
    // Always include concise baseline context when query is unfamiliar so model honestly answers unavailable/off-topic
    selected = all.filter((c) => c.id === 'profile-summary' || c.id === 'experience-timeline' || c.id === 'contact-public');
  }

  // Always keep profile grounding alongside specialized queries if budget allows
  if (!selected.some((c) => c.id === 'profile-summary')) {
    const profileChunk = all.find((c) => c.id === 'profile-summary');
    if (profileChunk) selected = [profileChunk, ...selected.slice(0, maxItems - 1)];
  }

  const matchedSlugs = selected
    .map((c) => c.slug)
    .filter((s): s is string => Boolean(s));

  return {
    chunks: selected,
    matchedSlugs,
    topScore: scored[0]?.score ?? 0,
  };
}
