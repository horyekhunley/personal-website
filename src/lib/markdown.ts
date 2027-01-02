import { Marked, type Tokens } from 'marked';
import { createHighlighter, type Highlighter } from 'shiki';

const SUPPORTED_LANGS = [
  'javascript',
  'js',
  'typescript',
  'ts',
  'python',
  'java',
  'bash',
  'shell',
  'json',
  'html',
  'css',
  'sql',
  'yaml',
  'go',
  'rust',
  'dockerfile',
  'markdown',
] as const;

let highlighterPromise: Promise<Highlighter> | null = null;

function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: ['github-light', 'github-dark'],
      langs: [...SUPPORTED_LANGS],
    });
  }
  return highlighterPromise;
}

export function stripHashnodeImageAlign(markdown: string): string {
  let inFence = false;
  let fenceChar = '';
  return String(markdown || '')
    .split('\n')
    .map((line) => {
      const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
      if (fenceMatch) {
        const marker = fenceMatch[1][0];
        if (!inFence) {
          inFence = true;
          fenceChar = marker;
        } else if (marker === fenceChar) {
          inFence = false;
          fenceChar = '';
        }
        return line;
      }
      if (inFence) return line;
      return line.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\s+align="[^"]*"\)/g, '![$1]($2)');
    })
    .join('\n');
}

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z0-9#]+;/gi, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export async function renderMarkdown(markdown: string): Promise<string> {
  const clean = stripHashnodeImageAlign(markdown);
  const highlighter = await getHighlighter();
  const loadedLangs = highlighter.getLoadedLanguages();

  const marked = new Marked({ async: false, gfm: true, breaks: false });

  marked.use({
    renderer: {
      code({ text, lang }: Tokens.Code): string {
        const normalizedLang = (lang || '').trim().split(/\s+/)[0].toLowerCase();
        const resolvedLang =
          normalizedLang && loadedLangs.includes(normalizedLang) ? normalizedLang : 'text';
        const html = highlighter.codeToHtml(text, {
          lang: resolvedLang,
          themes: {
            light: 'github-light',
            dark: 'github-dark',
          },
          defaultColor: false,
        });
        return `<div class="code-block" data-lang="${resolvedLang}">${html}</div>\n`;
      },
      heading(token: Tokens.Heading): string {
        const inner = this.parser.parseInline(token.tokens);
        const id = slugifyHeading(token.text);
        const idAttr = id ? ` id="${id}"` : '';
        return `<h${token.depth}${idAttr}>${inner}</h${token.depth}>\n`;
      },
    },
  });

  return marked.parse(clean) as string;
}
