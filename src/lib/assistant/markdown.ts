/**
 * Sanitized zero-`innerHTML` Markdown-to-DOM renderer for Ask Shibili responses.
 * Supports paragraphs, headings, bold text, inline code, bullet/ordered lists,
 * and safe links (`https:`, `mailto:`, `/`, `#`).
 */

function isSafeHref(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return true;
  try {
    const parsed = new URL(trimmed, 'https://example.invalid');
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

function appendInlineFormatted(container: HTMLElement, text: string): void {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      container.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      const strong = document.createElement('strong');
      strong.className = 'font-semibold text-[#0F172A] dark:text-[#F8FAFC]';
      strong.textContent = token.slice(2, -2);
      container.appendChild(strong);
    } else if (
      (token.startsWith('*') && token.endsWith('*') && token.length > 2) ||
      (token.startsWith('_') && token.endsWith('_') && token.length > 2)
    ) {
      const em = document.createElement('em');
      em.className = 'italic text-[#475569] dark:text-[#CBD5E1]';
      em.textContent = token.slice(1, -1);
      container.appendChild(em);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      const code = document.createElement('code');
      code.className =
        'rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[0.85em] text-[#0F172A] dark:bg-slate-800 dark:text-sky-200';
      code.textContent = token.slice(1, -1);
      container.appendChild(code);
    } else if (token.startsWith('[')) {
      const splitIdx = token.indexOf('](');
      const label = token.slice(1, splitIdx);
      const href = token.slice(splitIdx + 2, -1);
      if (isSafeHref(href)) {
        const a = document.createElement('a');
        a.href = href;
        a.textContent = label;
        a.className =
          'font-medium text-[#2563EB] underline underline-offset-2 hover:text-[#1D4ED8] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#38BDF8] dark:hover:text-[#7DD3FC] dark:focus-visible:ring-[#38BDF8]';
        if (href.startsWith('http://') || href.startsWith('https://')) {
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
        }
        container.appendChild(a);
      } else {
        container.appendChild(document.createTextNode(label));
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    container.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

export function renderSafeMarkdown(target: HTMLElement, rawMarkdown: string): void {
  target.replaceChildren();
  const lines = rawMarkdown.replace(/\r\n/g, '\n').split('\n');

  let listEl: HTMLUListElement | HTMLOListElement | null = null;
  let listType: 'ul' | 'ol' | null = null;
  let paragraphLines: string[] = [];
  let tableRows: string[][] = [];

  const isSeparatorRow = (cells: string[]) =>
    cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));

  const parsePipeCells = (line: string) =>
    line
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim());

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const p = document.createElement('p');
    p.className = 'leading-[1.6] text-[#0F172A]/90 dark:text-[#E2E8F0]';
    appendInlineFormatted(p, paragraphLines.join(' '));
    target.appendChild(p);
    paragraphLines = [];
  };

  const flushList = () => {
    if (listEl) {
      target.appendChild(listEl);
      listEl = null;
      listType = null;
    }
  };

  const flushTable = () => {
    if (tableRows.length === 0) return;
    const wrap = document.createElement('div');
    wrap.className = 'my-1.5 overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#263244]';
    const table = document.createElement('table');
    table.className = 'w-full border-collapse text-left text-[12px]';

    let bodyStart = 0;
    if (tableRows.length >= 2 && isSeparatorRow(tableRows[1])) {
      const thead = document.createElement('thead');
      thead.className = 'bg-[#F8FAFC] dark:bg-[#151B25]';
      const tr = document.createElement('tr');
      tableRows[0].forEach((cell) => {
        const th = document.createElement('th');
        th.className = 'border-b border-[#E2E8F0] px-2.5 py-1.5 font-semibold text-[#0F172A] dark:border-[#263244] dark:text-[#F8FAFC]';
        appendInlineFormatted(th, cell);
        tr.appendChild(th);
      });
      thead.appendChild(tr);
      table.appendChild(thead);
      bodyStart = 2;
    }

    const tbody = document.createElement('tbody');
    for (let r = bodyStart; r < tableRows.length; r++) {
      if (isSeparatorRow(tableRows[r])) continue;
      const tr = document.createElement('tr');
      tr.className = 'border-t border-[#E2E8F0]/70 dark:border-[#263244]/70';
      tableRows[r].forEach((cell) => {
        const td = document.createElement('td');
        td.className = 'px-2.5 py-1.5 align-top text-[#334155] dark:text-[#CBD5E1]';
        appendInlineFormatted(td, cell);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    target.appendChild(wrap);
    tableRows = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      flushTable();
      continue;
    }

    if (line.startsWith('|') && line.includes('|', 1)) {
      flushParagraph();
      flushList();
      tableRows.push(parsePipeCells(line));
      continue;
    }
    flushTable();

    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      flushList();
      const h = document.createElement('p');
      h.className = 'mt-2 font-heading text-[13px] font-bold tracking-tight text-[#0F172A] first:mt-0 dark:text-[#F8FAFC]';
      appendInlineFormatted(h, headingMatch[1]);
      target.appendChild(h);
      continue;
    }

    const ulMatch = line.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      if (listType !== 'ul') {
        flushList();
        listEl = document.createElement('ul');
        listEl.className = 'list-disc space-y-1.5 pl-4 text-[#334155] dark:text-[#CBD5E1]';
        listType = 'ul';
      }
      const li = document.createElement('li');
      li.className = 'leading-[1.55]';
      appendInlineFormatted(li, ulMatch[1]);
      listEl!.appendChild(li);
      continue;
    }

    const olMatch = line.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      if (listType !== 'ol') {
        flushList();
        listEl = document.createElement('ol');
        listEl.className = 'list-decimal space-y-1.5 pl-4 text-[#334155] dark:text-[#CBD5E1]';
        listType = 'ol';
      }
      const li = document.createElement('li');
      li.className = 'leading-[1.55]';
      appendInlineFormatted(li, olMatch[1]);
      listEl!.appendChild(li);
      continue;
    }

    flushList();
    paragraphLines.push(line);
  }

  flushParagraph();
  flushList();
  flushTable();
}
