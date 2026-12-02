export interface ExtractedMeta {
  title: string;
  canonical: string;
  tags: Record<string, string>;
}

export interface AuditReport {
  ok: boolean;
  score: number;
  title: string;
  canonical: string;
  tags: Record<string, string>;
  jsonLd: unknown[];
  errors: string[];
  warnings: string[];
}

export function decodeHtmlEntities(str: string): string;
export function extractMeta(html: string): ExtractedMeta;
export function extractJsonLd(html: string): { items: unknown[]; errors: string[] };
export function auditHtml(html: string): AuditReport;
