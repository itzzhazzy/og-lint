export interface ExtractedMeta {
  title: string;
  canonical: string;
  tags: Record<string, string>;
}

export interface AuditReport {
  ok: boolean;
  title: string;
  canonical: string;
  tags: Record<string, string>;
  errors: string[];
  warnings: string[];
}

export function decodeHtmlEntities(str: string): string;
export function extractMeta(html: string): ExtractedMeta;
export function auditHtml(html: string): AuditReport;
