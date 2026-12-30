import type { CrossRefResult } from '../types';
import { splitReferences, type CitationStyle } from './citationValidator';

export interface ParsedRefFields {
  authors: string[];
  year: string;
  title: string;
  journal: string;
  volume: string;
  issue: string;
  pages: string;
  doi: string;
}

const DOI_RE = /\b(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)\b/i;

export function extractDoi(text: string): string | undefined {
  const m = text.match(DOI_RE);
  if (!m) return undefined;
  return m[1].replace(/[.,;)\]]+$/, '');
}

export function parseReferenceFields(raw: string): ParsedRefFields {
  const cleaned = raw.replace(/^\s*(?:\[\d+\]|\d+[.)])\s*/, '').trim();
  const doi = extractDoi(cleaned) || '';
  const yearMatch = cleaned.match(/\b((?:19|20)\d{2})\b/) || cleaned.match(/\b(1[34]\d{2})\b/);
  const year = yearMatch ? yearMatch[1] : '';

  let authorsPart = '';
  let remainder = cleaned;
  const parenYearIdx = cleaned.search(/\(\s*(?:19|20|13|14)\d{2}[a-z]?\s*\)/);
  if (parenYearIdx > 0) {
    authorsPart = cleaned.slice(0, parenYearIdx).replace(/[.,\s]+$/, '').trim();
    remainder = cleaned.slice(parenYearIdx).replace(/^\([^)]*\)\.?\s*/, '').trim();
  } else {
    const firstDot = cleaned.indexOf('.');
    if (firstDot > 3 && firstDot < 120) {
      authorsPart = cleaned.slice(0, firstDot).trim();
      remainder = cleaned.slice(firstDot + 1).trim();
    }
  }

  const authors = authorsPart
    ? authorsPart
        .split(/\s*(?:&|\band\b|،|;)\s*/i)
        .map((a) => a.trim())
        .filter(Boolean)
    : [];

  const titleMatch = remainder.match(/^"([^"]+)"/) || remainder.match(/^([^.]+)\./);
  const title = (titleMatch ? titleMatch[1] : remainder.slice(0, 120)).trim();

  const afterTitle = titleMatch ? remainder.slice(titleMatch[0].length).trim() : '';
  const volIssue = afterTitle.match(/(\d+)\s*\(\s*([^)]+)\s*\)/);
  const pagesMatch = afterTitle.match(/(?:pp?\.\s*|:|\s)(\d+\s*[-–]\s*\d+)/i);
  const journalPart = afterTitle.split(/[,:\d]/)[0]?.replace(/\.$/, '').trim() || '';

  return {
    authors,
    year,
    title,
    journal: journalPart,
    volume: volIssue ? volIssue[1] : '',
    issue: volIssue ? volIssue[2] : '',
    pages: pagesMatch ? pagesMatch[1].replace(/\s+/g, '') : '',
    doi,
  };
}

function makeCiteKey(fields: ParsedRefFields, index: number): string {
  const firstAuthor = (fields.authors[0] || `ref${index + 1}`)
    .split(/[,\s]+/)[0]
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
  const base = firstAuthor || `ref${index + 1}`;
  return `${base}${fields.year || index + 1}`;
}

export function formatReferenceFromMetadata(
  meta: Pick<CrossRefResult, 'authors' | 'year' | 'title' | 'journal' | 'volume' | 'issue' | 'pages' | 'doi'>,
  style: CitationStyle,
  index = 1,
): string {
  const authors = meta.authors || [];
  const year = meta.year ? String(meta.year) : 'n.d.';
  const title = (meta.title || 'Untitled').replace(/\.$/, '');
  const journal = meta.journal || '';
  const vol = meta.volume || '';
  const issue = meta.issue || '';
  const pages = meta.pages || '';
  const doi = meta.doi ? `https://doi.org/${meta.doi}` : '';

  const authorListApa =
    authors.length === 0
      ? 'Unknown.'
      : authors.length === 1
        ? `${authors[0]}.`
        : `${authors.slice(0, -1).join(', ')}, & ${authors[authors.length - 1]}.`;

  if (style === 'apa') {
    const volPart = vol ? (issue ? `*${journal}*, *${vol}*(${issue})` : `*${journal}*, *${vol}*`) : journal ? `*${journal}*` : '';
    const tail = [volPart, pages].filter(Boolean).join(', ');
    return `${authorListApa} (${year}). ${title}.${tail ? ` ${tail}.` : ''}${doi ? ` ${doi}` : ''}`.trim();
  }

  if (style === 'ieee') {
    const authorIeee = authors.length > 0 ? authors.join(', ') : 'Unknown';
    const parts = [
      `[${index}] ${authorIeee}, "${title},"`,
      journal ? `*${journal}*,` : '',
      vol ? `vol. ${vol},` : '',
      issue ? `no. ${issue},` : '',
      pages ? `pp. ${pages},` : '',
      `${year}.`,
      meta.doi ? `doi: ${meta.doi}.` : '',
    ].filter(Boolean);
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  if (style === 'vancouver') {
    const authorVan = authors.length > 0 ? authors.join(', ') : 'Unknown';
    const loc = `${year}${vol ? `;${vol}` : ''}${issue ? `(${issue})` : ''}${pages ? `:${pages}` : ''}.`;
    return `${index}. ${authorVan}. ${title}. ${journal ? `${journal}. ` : ''}${loc}${doi ? ` doi:${meta.doi}` : ''}`.trim();
  }

  if (style === 'harvard') {
    const authorHarv = authors.length > 0 ? authors.join(', ') : 'Unknown';
    return `${authorHarv} (${year}) '${title}', ${journal ? `*${journal}*` : ''}${vol ? `, ${vol}` : ''}${issue ? `(${issue})` : ''}${pages ? `, pp. ${pages}` : ''}.${doi ? ` Available at: ${doi}.` : ''}`.trim();
  }

  // Chicago
  const authorChi = authors.length > 0 ? authors.join(', ') : 'Unknown';
  return `${authorChi}. "${title}." ${journal ? `*${journal}* ` : ''}${vol}${issue ? `, no. ${issue}` : ''} (${year})${pages ? `: ${pages}` : ''}.${doi ? ` ${doi}.` : ''}`.replace(/\s+/g, ' ').trim();
}

export function exportReferencesToBibtex(
  referencesText: string,
  style: CitationStyle = 'apa',
  verifiedMeta?: CrossRefResult[],
): string {
  const rawEntries = splitReferences(referencesText, style);
  const items: ParsedRefFields[] =
    rawEntries.length > 0
      ? rawEntries.map((raw, i) => {
          const v = verifiedMeta?.[i];
          if (v && v.status === 'verified' && v.title) {
            return {
              authors: v.authors || [],
              year: v.year ? String(v.year) : '',
              title: v.title,
              journal: v.journal || '',
              volume: v.volume || '',
              issue: v.issue || '',
              pages: v.pages || '',
              doi: v.doi || '',
            };
          }
          return parseReferenceFields(raw);
        })
      : (verifiedMeta || [])
          .filter((v) => v.status === 'verified')
          .map((v) => ({
            authors: v.authors || [],
            year: v.year ? String(v.year) : '',
            title: v.title || '',
            journal: v.journal || '',
            volume: v.volume || '',
            issue: v.issue || '',
            pages: v.pages || '',
            doi: v.doi || '',
          }));

  return items
    .map((f, i) => {
      const key = makeCiteKey(f, i);
      const lines = [
        `@article{${key},`,
        `  title = {${f.title || 'Untitled'}},`,
        f.authors.length ? `  author = {${f.authors.join(' and ')}},` : '',
        f.journal ? `  journal = {${f.journal}},` : '',
        f.year ? `  year = {${f.year}},` : '',
        f.volume ? `  volume = {${f.volume}},` : '',
        f.issue ? `  number = {${f.issue}},` : '',
        f.pages ? `  pages = {${f.pages}},` : '',
        f.doi ? `  doi = {${f.doi}},` : '',
        `}`,
      ].filter(Boolean);
      return lines.join('\n');
    })
    .join('\n\n');
}

export function exportReferencesToRis(
  referencesText: string,
  style: CitationStyle = 'apa',
  verifiedMeta?: CrossRefResult[],
): string {
  const rawEntries = splitReferences(referencesText, style);
  const items: ParsedRefFields[] = rawEntries.map((raw, i) => {
    const v = verifiedMeta?.[i];
    if (v && v.status === 'verified' && v.title) {
      return {
        authors: v.authors || [],
        year: v.year ? String(v.year) : '',
        title: v.title,
        journal: v.journal || '',
        volume: v.volume || '',
        issue: v.issue || '',
        pages: v.pages || '',
        doi: v.doi || '',
      };
    }
    return parseReferenceFields(raw);
  });

  return items
    .map((f) => {
      const [sp, ep] = f.pages.split(/[-–]/);
      const lines = [
        'TY  - JOUR',
        ...f.authors.map((a) => `AU  - ${a}`),
        f.title ? `TI  - ${f.title}` : '',
        f.journal ? `JO  - ${f.journal}` : '',
        f.year ? `PY  - ${f.year}` : '',
        f.volume ? `VL  - ${f.volume}` : '',
        f.issue ? `IS  - ${f.issue}` : '',
        sp ? `SP  - ${sp}` : '',
        ep ? `EP  - ${ep}` : '',
        f.doi ? `DO  - ${f.doi}` : '',
        'ER  - ',
      ].filter(Boolean);
      return lines.join('\n');
    })
    .join('\n\n');
}

export interface ManuscriptSection {
  id: string;
  heading: string;
  body: string;
}

export function parseMarkdownSections(
  markdown: string,
  preferredHeadings: string[] = ['چکیده', 'مقدمه', 'روش‌شناسی', 'نتایج', 'بحث', 'نتیجه‌گیری', 'منابع'],
): ManuscriptSection[] {
  const normalized = markdown.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return preferredHeadings.map((h, i) => ({ id: `sec-${i}`, heading: h, body: '' }));
  }

  const lines = normalized.split('\n');
  const sections: ManuscriptSection[] = [];
  let currentHeading = '';
  let currentLines: string[] = [];

  for (const line of lines) {
    const match = line.match(/^#{1,3}\s+(.+)$/);
    if (match) {
      if (currentHeading || currentLines.some((l) => l.trim())) {
        sections.push({
          id: `sec-${sections.length}`,
          heading: currentHeading || 'مقدمه',
          body: currentLines.join('\n').trim(),
        });
      }
      currentHeading = match[1].trim();
      currentLines = [];
    } else {
      currentLines.push(line);
    }
  }
  if (currentHeading || currentLines.some((l) => l.trim())) {
    sections.push({
      id: `sec-${sections.length}`,
      heading: currentHeading || 'متن مقاله',
      body: currentLines.join('\n').trim(),
    });
  }

  return sections;
}

export function assembleMarkdownSections(sections: ManuscriptSection[]): string {
  return sections
    .map((s) => `## ${s.heading.trim()}\n\n${s.body.trim()}`.trimEnd())
    .join('\n\n');
}

export interface DiffLine {
  type: 'same' | 'added' | 'removed';
  text: string;
}

export function computeLineDiff(original: string, revised: string): DiffLine[] {
  const a = original.replace(/\r\n/g, '\n').split('\n');
  const b = revised.replace(/\r\n/g, '\n').split('\n');
  const max = Math.max(a.length, b.length);
  const diff: DiffLine[] = [];

  // Compact line-level comparison bounded cleanly for responsive side-by-side preview
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      diff.push({ type: 'same', text: a[i] });
      i += 1;
      j += 1;
    } else if (i < a.length && j < b.length && max <= 250 && a[i + 1] === b[j]) {
      diff.push({ type: 'removed', text: a[i] });
      i += 1;
    } else if (i < a.length && j < b.length && max <= 250 && a[i] === b[j + 1]) {
      diff.push({ type: 'added', text: b[j] });
      j += 1;
    } else {
      if (i < a.length) {
        diff.push({ type: 'removed', text: a[i] });
        i += 1;
      }
      if (j < b.length) {
        diff.push({ type: 'added', text: b[j] });
        j += 1;
      }
    }
  }
  return diff;
}
