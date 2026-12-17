import React from 'react';

interface MarkdownDisplayProps {
  content: string;
}

/**
 * Safe React-only Markdown renderer (zero dangerouslySetInnerHTML).
 * Supports headings, bullet/numbered lists, bold, and inline code.
 */
function renderInlineTokens(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#F5F1E8]">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-md border border-[#C8B6FF]/20 bg-[#8B5CF6]/15 px-1.5 py-0.5 font-mono text-xs text-[#C8B6FF]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function MarkdownDisplay({ content }: MarkdownDisplayProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: Array<{ ordered: boolean; text: string }> = [];

  const flushList = (keySeed: number) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    if (isOrdered) {
      blocks.push(
        <ol
          key={`list-${keySeed}`}
          className="my-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#F5F1E8]/88 marker:font-mono marker:text-[#FF7A3D]"
        >
          {listItems.map((item, i) => (
            <li key={i} className="pl-1">
              {renderInlineTokens(item.text)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul
          key={`list-${keySeed}`}
          className="my-3 space-y-2 pl-1 text-sm leading-relaxed text-[#F5F1E8]/88"
        >
          {listItems.map((item, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C8B6FF]"
                aria-hidden="true"
              />
              <span className="flex-1">{renderInlineTokens(item.text)}</span>
            </li>
          ))}
        </ul>
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(index);
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0].ordered) flushList(index);
      listItems.push({ ordered: false, text: bulletMatch[1] });
      return;
    }

    const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) flushList(index);
      listItems.push({ ordered: true, text: orderedMatch[1] });
      return;
    }

    flushList(index);

    if (line.startsWith('### ')) {
      blocks.push(
        <h4
          key={`h3-${index}`}
          className="mt-5 mb-2 font-display text-base font-bold text-[#C8B6FF]"
        >
          {renderInlineTokens(line.slice(4))}
        </h4>
      );
      return;
    }

    if (line.startsWith('## ')) {
      blocks.push(
        <h3
          key={`h2-${index}`}
          className="mt-6 mb-2.5 border-b border-[#C8B6FF]/14 pb-1.5 font-display text-lg font-extrabold tracking-tight text-[#F5F1E8]"
        >
          {renderInlineTokens(line.slice(3))}
        </h3>
      );
      return;
    }

    if (line.startsWith('# ')) {
      blocks.push(
        <h2
          key={`h1-${index}`}
          className="mt-6 mb-3 font-display text-xl font-extrabold tracking-tight text-[#F5F1E8]"
        >
          {renderInlineTokens(line.slice(2))}
        </h2>
      );
      return;
    }

    blocks.push(
      <p key={`p-${index}`} className="my-2.5 text-sm leading-relaxed text-[#F5F1E8]/88">
        {renderInlineTokens(line)}
      </p>
    );
  });

  flushList(lines.length + 1);

  return <div className="space-y-1">{blocks}</div>;
}
