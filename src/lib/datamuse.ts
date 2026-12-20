export interface RhymeWord {
  word: string
  score?: number
  numSyllables?: number
}

export interface RhymeBundle {
  perfect: RhymeWord[]
  slant: RhymeWord[]
  related: RhymeWord[]
}

const DATAMUSE_ENDPOINT = 'https://api.datamuse.com/words'

async function queryDatamuse(
  params: Record<string, string>,
  excludeWord: string,
  signal?: AbortSignal
): Promise<RhymeWord[]> {
  const url = new URL(DATAMUSE_ENDPOINT)
  for (const [key, val] of Object.entries(params)) {
    url.searchParams.set(key, val)
  }
  url.searchParams.set('md', 's')
  url.searchParams.set('max', '28')

  const res = await fetch(url.toString(), { signal })
  if (!res.ok) {
    throw new Error(`Datamuse responded with ${res.status}`)
  }

  const data = (await res.json()) as Array<{
    word: string
    score?: number
    numSyllables?: number
  }>

  const normalizedTarget = excludeWord.trim().toLowerCase()
  const seen = new Set<string>()
  const output: RhymeWord[] = []

  for (const item of data) {
    const w = item.word?.trim()
    if (!w) continue
    const lower = w.toLowerCase()
    if (lower === normalizedTarget || seen.has(lower)) continue
    seen.add(lower)
    output.push({
      word: w,
      score: item.score,
      numSyllables: item.numSyllables,
    })
  }

  return output
}

export async function fetchRhymeBundle(
  query: string,
  signal?: AbortSignal
): Promise<RhymeBundle> {
  const clean = query.trim().toLowerCase()
  if (!clean) {
    return { perfect: [], slant: [], related: [] }
  }

  const [perfectRes, slantRes, relatedRes] = await Promise.allSettled([
    queryDatamuse({ rel_rhy: clean }, clean, signal),
    queryDatamuse({ rel_nry: clean }, clean, signal),
    queryDatamuse({ ml: clean }, clean, signal),
  ])

  if (
    perfectRes.status === 'rejected' &&
    slantRes.status === 'rejected' &&
    relatedRes.status === 'rejected'
  ) {
    const reason = perfectRes.reason
    if (reason instanceof DOMException && reason.name === 'AbortError') {
      throw reason
    }
    throw new Error('Could not reach Datamuse API. Check your internet connection.')
  }

  return {
    perfect: perfectRes.status === 'fulfilled' ? perfectRes.value : [],
    slant: slantRes.status === 'fulfilled' ? slantRes.value : [],
    related: relatedRes.status === 'fulfilled' ? relatedRes.value : [],
  }
}
