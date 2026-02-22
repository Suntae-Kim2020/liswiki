'use client';

import { useCallback, useMemo } from 'react';

interface TocItem {
  id: string;
  text: string;
  level: number;
}

interface TableOfContentsProps {
  contentHtml: string;
  shadowRoot?: ShadowRoot | null;
}

/** heading text → anchor id */
export function generateHeadingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\sㄱ-힣가-힣]/g, '')
    .replace(/\s+/g, '-');
}

/** HTML 문자열의 h1-h4 태그에 id 속성을 삽입하여 반환 */
export function injectHeadingIds(html: string): string {
  const counts: Record<string, number> = {};
  return html.replace(/<h([1-4])([^>]*)>([\s\S]*?)<\/h[1-4]>/gi, (full, level, attrs, inner) => {
    // 이미 id가 있으면 그대로 유지
    if (/\bid\s*=\s*"/i.test(attrs)) return full;
    const text = inner.replace(/<[^>]+>/g, '').trim();
    if (!text) return full;
    let id = generateHeadingId(text);
    // 중복 id 방지
    counts[id] = (counts[id] || 0) + 1;
    if (counts[id] > 1) id = `${id}-${counts[id]}`;
    return `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
  });
}

export function TableOfContents({ contentHtml, shadowRoot }: TableOfContentsProps) {
  const items = useMemo(() => {
    const headingRegex = /<h([1-4])[^>]*>([\s\S]*?)<\/h[1-4]>/gi;
    const result: TocItem[] = [];
    const counts: Record<string, number> = {};
    let match;

    while ((match = headingRegex.exec(contentHtml)) !== null) {
      const level = parseInt(match[1]);
      const textContent = match[2].replace(/<[^>]+>/g, '').trim();
      if (!textContent) continue;

      let id = generateHeadingId(textContent);
      counts[id] = (counts[id] || 0) + 1;
      if (counts[id] > 1) id = `${id}-${counts[id]}`;

      result.push({ id, text: textContent, level });
    }

    return result;
  }, [contentHtml]);

  const handleClick = useCallback((e: React.MouseEvent, id: string) => {
    e.preventDefault();
    // Shadow DOM 내부 또는 일반 DOM에서 heading 찾기
    const root = shadowRoot || document;
    const el = root.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [shadowRoot]);

  if (items.length === 0) return null;

  return (
    <nav className="border rounded-md p-4 bg-muted/30">
      <h3 className="font-semibold text-sm mb-3">목차</h3>
      <ul className="space-y-1">
        {items.map((item, index) => (
          <li
            key={index}
            style={{ paddingLeft: `${(item.level - 1) * 16}px` }}
          >
            <a
              href={`#${item.id}`}
              onClick={(e) => handleClick(e, item.id)}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {item.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
