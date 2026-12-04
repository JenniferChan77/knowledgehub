export function encodeCursor(articleId: number): string {
  return Buffer.from(JSON.stringify({ id: articleId })).toString('base64url');
}

// Returns the article id, or null if the cursor is malformed.
export function decodeCursor(cursor: string): number | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'id' in parsed &&
      typeof parsed.id === 'number' &&
      Number.isInteger(parsed.id) &&
      parsed.id > 0
    ) {
      return parsed.id;
    }
    return null;
  } catch {
    return null; // not valid base64 or not valid JSON
  }
}
