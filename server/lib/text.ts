export interface ReadingToken {
  word: string
  normalized: string
  trailing: string
}

export function normalizeWord(word: string): string {
  return word
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
}

export function tokenizeReading(body: string): ReadingToken[] {
  const tokens: ReadingToken[] = []
  const pattern = /([\p{L}\p{N}]+)([^\p{L}\p{N}]*)/gu
  for (const match of body.matchAll(pattern)) {
    const word = match[1] ?? ''
    tokens.push({
      word,
      normalized: normalizeWord(word),
      trailing: match[2] ?? '',
    })
  }
  return tokens
}
