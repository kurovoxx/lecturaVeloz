import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { handleAnalyze } from '../server/entries/analyze'
import { handleReportPdf } from '../server/entries/report-pdf'

for (const file of ['.env.local', '.env']) {
  if (existsSync(file)) {
    try {
      process.loadEnvFile(file)
    } catch {
      // El archivo existe pero no se pudo cargar; se usan las variables actuales.
    }
  }
}

const port = Number(process.env.PORT ?? 8787)

const server = createServer(async (request, response) => {
  const url = request.url ?? '/'

  if (url !== '/api/analyze' && url !== '/api/report-pdf') {
    response.statusCode = 404
    response.setHeader('Content-Type', 'application/json')
    response.end(JSON.stringify({ error: 'Not found' }))
    return
  }

  let rawBody = ''
  for await (const chunk of request) {
    rawBody += chunk
  }

  let body: unknown = undefined
  if (rawBody) {
    try {
      body = JSON.parse(rawBody)
    } catch {
      body = rawBody
    }
  }

  if (url === '/api/report-pdf') {
    const result = await handleReportPdf({
      method: request.method ?? 'GET',
      authorization: request.headers.authorization,
      body,
    })

    response.statusCode = result.status
    response.setHeader('Content-Type', result.contentType)
    if (result.filename) {
      response.setHeader(
        'Content-Disposition',
        `attachment; filename="${result.filename}"`,
      )
    }
    if (result.body instanceof Uint8Array) {
      response.end(Buffer.from(result.body))
    } else {
      response.end(JSON.stringify(result.body))
    }
    return
  }

  const result = await handleAnalyze({
    method: request.method ?? 'GET',
    authorization: request.headers.authorization,
    body,
  })

  response.statusCode = result.status
  response.setHeader('Content-Type', 'application/json')
  response.end(JSON.stringify(result.body))
})

server.listen(port, () => {
  console.log(`API local en http://localhost:${port}/api/analyze y /api/report-pdf`)
})
