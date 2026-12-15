/*
 * Plain-text sanitizer for user-visible notice text. The backend already
 * strips markup, but notices must never be rendered as HTML anywhere, so the
 * website keeps a last line of defense for previews, share text and title
 * attributes. Never use dangerouslySetInnerHTML with notice content.
 */
export function sanitizeText(input: string | null | undefined, max = 2000): string {
  if (!input) return '';
  return input
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function sanitizeMultiline(input: string | null | undefined, max = 2000): string {
  if (!input) return '';
  return input
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}
