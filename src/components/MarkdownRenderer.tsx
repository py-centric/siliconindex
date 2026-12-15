import React from 'react';
import { parseMarkdownBlocks, parseInlineMarkdown, InlineToken } from '../utils/blog';

interface MarkdownRendererProps {
  markdown: string;
  className?: string;
}

function renderInlineTokens(text: string): React.ReactNode {
  const tokens: InlineToken[] = parseInlineMarkdown(text);
  return tokens.map((token, idx) => {
    if (token.type === 'bold') {
      return (
        <strong key={idx} className="font-semibold text-white">
          {token.content}
        </strong>
      );
    }
    if (token.type === 'italic') {
      return (
        <em key={idx} className="italic text-slate-200">
          {token.content}
        </em>
      );
    }
    if (token.type === 'code') {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700/70 font-mono text-[0.9em] text-indigo-200"
        >
          {token.content}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token.content}</React.Fragment>;
  });
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  markdown,
  className = '',
}) => {
  const blocks = parseMarkdownBlocks(markdown);

  if (blocks.length === 0) {
    return (
      <div className="text-sm text-slate-500 italic py-4">
        No Markdown content written yet. Start typing in the editor to preview your formatted dispatch.
      </div>
    );
  }

  return (
    <div className={`space-y-6 ${className}`} data-testid="markdown-rendered-body">
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'heading':
            if (block.level === 3) {
              return (
                <h3
                  key={index}
                  className="text-lg font-semibold text-indigo-200 tracking-tight pt-2"
                >
                  {renderInlineTokens(block.text)}
                </h3>
              );
            }
            return (
              <h2
                key={index}
                className="text-xl sm:text-2xl font-bold text-white tracking-tight pt-4 border-t border-slate-800/70 first:border-t-0 first:pt-0"
              >
                {renderInlineTokens(block.text)}
              </h2>
            );

          case 'paragraph':
            return (
              <p
                key={index}
                className="text-base sm:text-[17px] text-slate-200 leading-[1.78] font-normal max-w-[68ch]"
              >
                {renderInlineTokens(block.text)}
              </p>
            );

          case 'blockquote':
            return (
              <blockquote
                key={index}
                className="my-5 pl-5 border-l-2 border-indigo-400 py-1.5 bg-indigo-950/15 rounded-r-xl pr-4"
              >
                <p className="text-base sm:text-lg font-medium text-indigo-100 italic leading-relaxed">
                  {renderInlineTokens(block.text)}
                </p>
              </blockquote>
            );

          case 'code':
            return (
              <div
                key={index}
                className="rounded-xl bg-slate-950/95 border border-slate-800/90 overflow-hidden"
              >
                <div className="px-3.5 py-1.5 bg-slate-900/80 border-b border-slate-800/80 flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                    {block.language || 'telemetry'}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">
                    RAW OUTPUT
                  </span>
                </div>
                <pre className="p-4 text-xs sm:text-sm font-mono text-emerald-300 overflow-x-auto leading-relaxed">
                  <code>{block.code}</code>
                </pre>
              </div>
            );

          case 'ul':
            return (
              <ul
                key={index}
                className="space-y-2 pl-5 list-disc marker:text-indigo-400 text-slate-200 text-base leading-relaxed max-w-[68ch]"
              >
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInlineTokens(item)}</li>
                ))}
              </ul>
            );

          case 'ol':
            return (
              <ol
                key={index}
                className="space-y-2 pl-5 list-decimal marker:text-indigo-400 marker:font-mono text-slate-200 text-base leading-relaxed max-w-[68ch]"
              >
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInlineTokens(item)}</li>
                ))}
              </ol>
            );

          case 'table':
            return (
              <div
                key={index}
                className="my-5 overflow-x-auto rounded-xl border border-slate-800/90 bg-slate-950/75"
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/80">
                      {block.headers.map((header, hIdx) => (
                        <th
                          key={hIdx}
                          className="px-4 py-2.5 text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold"
                        >
                          {renderInlineTokens(header)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-xs sm:text-sm">
                    {block.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className="hover:bg-slate-900/40 transition-colors"
                      >
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-4 py-2.5 ${
                              cIdx === 0
                                ? 'font-medium text-white'
                                : 'font-mono tabular-nums text-slate-300'
                            }`}
                          >
                            {renderInlineTokens(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'hr':
            return <hr key={index} className="border-slate-800/80 my-6" />;

          default:
            return null;
        }
      })}
    </div>
  );
};
