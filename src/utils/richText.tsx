import React from 'react';

export interface RichTextToken {
  type: 'text' | 'bold' | 'italic' | 'bold-italic';
  value: string;
}

/**
 * Normalizes simple inline HTML bold/italic formatting tags (`<b>`, `<strong>`, `<i>`, `<em>`)
 * cleanly into safe marker syntax before tokenizing—never injects raw HTML into the DOM.
 */
function normalizeInlineMarkers(input: string): string {
  return String(input || '')
    .replace(/<(b|strong)\b[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**')
    .replace(/<(i|em)\b[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*');
}

/**
 * Tokenizes plain strings containing `***bold italic***`, `**bold**`, `*italic*`,
 * or `<b>`/`<i>` markup into safe React render tokens.
 */
export function parseRichTextTokens(input: string): RichTextToken[] {
  const normalized = normalizeInlineMarkers(input);
  if (!normalized) return [];

  const tokens: RichTextToken[] = [];
  const pattern = /(\*\*\*[^*]+?\*\*\*|\*\*[^*]+?\*\*|\*[^*\n]+?\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: normalized.slice(lastIndex, match.index) });
    }

    const segment = match[0];
    if (segment.startsWith('***') && segment.endsWith('***') && segment.length > 6) {
      tokens.push({ type: 'bold-italic', value: segment.slice(3, -3) });
    } else if (segment.startsWith('**') && segment.endsWith('**') && segment.length > 4) {
      tokens.push({ type: 'bold', value: segment.slice(2, -2) });
    } else if (segment.startsWith('*') && segment.endsWith('*') && segment.length > 2) {
      tokens.push({ type: 'italic', value: segment.slice(1, -1) });
    } else {
      tokens.push({ type: 'text', value: segment });
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < normalized.length) {
    tokens.push({ type: 'text', value: normalized.slice(lastIndex) });
  }

  return tokens;
}

/**
 * Strips formatting markers (`**`, `*`, `<b>`, `<i>`) for plain-text SEO metadata, excerpts, and alt attributes.
 */
export function stripRichTextMarkers(input: string): string {
  return parseRichTextTokens(input)
    .map((token) => token.value)
    .join('');
}

/**
 * Renders formatted bold/italic copy safely via React JSX nodes (zero dangerouslySetInnerHTML).
 */
export const RichTextContent: React.FC<{
  text: string;
  className?: string;
}> = ({ text, className }) => {
  const tokens = parseRichTextTokens(text);
  if (tokens.length === 0) return null;

  return (
    <span className={className}>
      {tokens.map((token, idx) => {
        if (token.type === 'bold-italic') {
          return (
            <strong key={idx} className="font-bold italic">
              {token.value}
            </strong>
          );
        }
        if (token.type === 'bold') {
          return (
            <strong key={idx} className="font-bold">
              {token.value}
            </strong>
          );
        }
        if (token.type === 'italic') {
          return (
            <em key={idx} className="italic">
              {token.value}
            </em>
          );
        }
        return <React.Fragment key={idx}>{token.value}</React.Fragment>;
      })}
    </span>
  );
};
