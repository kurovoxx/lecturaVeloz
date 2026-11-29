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

export function alignLiveWords(expected: ReadingToken[], transcript: string): number {
  const spoken = transcript.trim().split(/\s+/).map(normalizeWord).filter(Boolean)

  if (spoken.length === 0 || expected.length === 0) return 0

  let pointer = 0
  for (const word of spoken) {
    if (pointer >= expected.length) break
    if (word === expected[pointer]?.normalized) {
      pointer += 1
      continue
    }
    if (word === expected[pointer + 1]?.normalized) {
      pointer += 2
      continue
    }

    let found = -1
    for (let lookahead = 2; lookahead <= 3; lookahead += 1) {
      if (word === expected[pointer + lookahead]?.normalized) {
        found = pointer + lookahead
        break
      }
    }
    pointer = found === -1 ? pointer + 1 : found + 1
  }

  return Math.min(pointer, expected.length)
}
