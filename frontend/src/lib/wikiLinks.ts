/**
 * Wiki link processing
 * Converts [[Page Title]] and [[Page Title|Display Text]] to HTML links
 */
export function processWikiLinks(html: string): string {
  // [[title|display]] format
  let result = html.replace(
    /\[\[([^\]|]+)\|([^\]]+)\]\]/g,
    (_, title, display) => {
      const slug = title
        .trim()
        .toLowerCase()
        .replace(/[^\w\sㄱ-힣가-힣-]/g, '')
        .replace(/\s+/g, '-');
      return `<a href="/wiki/${slug}" class="wiki-link">${display.trim()}</a>`;
    }
  );

  // [[title]] format
  result = result.replace(
    /\[\[([^\]]+)\]\]/g,
    (_, title) => {
      const trimmed = title.trim();
      const slug = trimmed
        .toLowerCase()
        .replace(/[^\w\sㄱ-힣가-힣-]/g, '')
        .replace(/\s+/g, '-');
      return `<a href="/wiki/${slug}" class="wiki-link">${trimmed}</a>`;
    }
  );

  return result;
}
