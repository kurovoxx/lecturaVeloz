import { build } from 'esbuild'
import { mkdir } from 'node:fs/promises'

const entries = [
  { entry: 'server/entries/analyze.ts', outfile: 'api/analyze.mjs' },
  { entry: 'server/entries/report-pdf.ts', outfile: 'api/report-pdf.mjs' },
]

await mkdir('api', { recursive: true })

for (const { entry, outfile } of entries) {
  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    packages: 'external',
    sourcemap: false,
    legalComments: 'none',
  })
}

console.log('API functions bundled: api/analyze.mjs, api/report-pdf.mjs')
