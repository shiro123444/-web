const DEFAULT_BASE_URL = 'https://api.minimaxi.com/v1'
const DEFAULT_MODEL = 'MiniMax-M2.7'
const DEFAULT_TIMEOUT_MS = 45_000
const DEFAULT_MAX_RETRIES = 4

function getRequiredEnv(name) {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`${name} is not configured`)
  }
  return value
}

export function getMiniMaxConfig() {
  return {
    baseUrl: (process.env.MINIMAX_BASE_URL || DEFAULT_BASE_URL).trim(),
    model: (process.env.MINIMAX_MODEL || DEFAULT_MODEL).trim(),
    fallbackModel: (process.env.MINIMAX_FALLBACK_MODEL || '').trim(),
    apiKey: getRequiredEnv('MINIMAX_API_KEY'),
    timeoutMs: Number(process.env.MINIMAX_TIMEOUT_MS || DEFAULT_TIMEOUT_MS),
    maxRetries: Number(process.env.MINIMAX_MAX_RETRIES || DEFAULT_MAX_RETRIES),
  }
}

function stripThinkBlocks(text) {
  return String(text || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim()
}

function normalizeContent(content) {
  if (typeof content === 'string') return stripThinkBlocks(content)
  if (Array.isArray(content)) {
    return stripThinkBlocks(
      content
        .map((item) => {
          if (typeof item === 'string') return item
          if (item && typeof item === 'object' && 'text' in item) {
            return String(item.text || '')
          }
          return ''
        })
        .join('')
        .trim()
    )
  }
  return ''
}

function createThinkStripper() {
  let inThink = false
  let pending = ''
  const openTag = '<think>'
  const closeTag = '</think>'

  return {
    push(chunk) {
      pending += String(chunk || '')
      let output = ''

      while (pending.length > 0) {
        if (inThink) {
          const closeIndex = pending.indexOf(closeTag)
          if (closeIndex === -1) {
            pending = pending.slice(-closeTag.length)
            break
          }
          pending = pending.slice(closeIndex + closeTag.length)
          inThink = false
          continue
        }

        const openIndex = pending.indexOf(openTag)
        if (openIndex === -1) {
          const safeLength = Math.max(0, pending.length - openTag.length)
          output += pending.slice(0, safeLength)
          pending = pending.slice(safeLength)
          break
        }

        output += pending.slice(0, openIndex)
        pending = pending.slice(openIndex + openTag.length)
        inThink = true
      }

      return output
    },

    flush() {
      if (inThink) return ''
      const output = pending
      pending = ''
      return output
    },
  }
}

async function requestMiniMax({
  baseUrl,
  apiKey,
  model,
  prompt,
  systemPrompt,
  temperature,
  stream,
  signal,
}) {
  return fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature,
      stream,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
    }),
    signal,
  })
}

function buildCandidateModels(model, fallbackModel) {
  const candidateModels = [model]
  if (fallbackModel && fallbackModel !== model) {
    candidateModels.push(fallbackModel)
  }
  return candidateModels
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

export async function generateMiniMaxAnswer({
  prompt,
  systemPrompt,
  temperature = 0.7,
}) {
  const { baseUrl, model, fallbackModel, apiKey, timeoutMs, maxRetries } =
    getMiniMaxConfig()
  const candidateModels = buildCandidateModels(model, fallbackModel)

  let lastError = null

  for (const candidateModel of candidateModels) {
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const startedAt = Date.now()
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

      try {
        const response = await requestMiniMax({
          baseUrl,
          apiKey,
          model: candidateModel,
          prompt,
          systemPrompt,
          temperature,
          stream: false,
          signal: controller.signal,
        })

        if (!response.ok) {
          const text = await response.text()
          const durationMs = Date.now() - startedAt
          console.warn(
            `[minimax] model=${candidateModel} attempt=${attempt + 1} status=${response.status} duration_ms=${durationMs}`
          )
          const error = new Error(`MiniMax API ${response.status}: ${text}`)
          lastError = error

          if (response.status === 529 && attempt < maxRetries) {
            await sleep(1500 * (attempt + 1))
            continue
          }

          if (
            response.status === 529 &&
            candidateModel !== candidateModels.at(-1)
          ) {
            break
          }

          throw error
        }

        const payload = await response.json()
        const content = normalizeContent(payload?.choices?.[0]?.message?.content)
        if (!content) {
          throw new Error('MiniMax returned empty content')
        }

        const durationMs = Date.now() - startedAt
        console.info(
          `[minimax] model=${candidateModel} attempt=${attempt + 1} status=200 duration_ms=${durationMs}`
        )
        return content
      } finally {
        clearTimeout(timeoutId)
      }
    }
  }

  throw lastError || new Error('MiniMax returned no usable response')
}

export async function* generateMiniMaxStream({
  prompt,
  systemPrompt,
  temperature = 0.7,
}) {
  const { baseUrl, model, fallbackModel, apiKey, timeoutMs, maxRetries } =
    getMiniMaxConfig()
  const candidateModels = buildCandidateModels(model, fallbackModel)

  let lastError = null

  for (const candidateModel of candidateModels) {
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const startedAt = Date.now()
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
      const stripper = createThinkStripper()
      let emittedAnyChunk = false

      try {
        const response = await requestMiniMax({
          baseUrl,
          apiKey,
          model: candidateModel,
          prompt,
          systemPrompt,
          temperature,
          stream: true,
          signal: controller.signal,
        })

        if (!response.ok || !response.body) {
          const text = await response.text()
          const durationMs = Date.now() - startedAt
          console.warn(
            `[minimax-stream] model=${candidateModel} attempt=${attempt + 1} status=${response.status} duration_ms=${durationMs}`
          )
          const error = new Error(`MiniMax API ${response.status}: ${text}`)
          lastError = error

          if (response.status === 529 && attempt < maxRetries) {
            await sleep(1500 * (attempt + 1))
            continue
          }

          if (
            response.status === 529 &&
            candidateModel !== candidateModels.at(-1)
          ) {
            break
          }

          throw error
        }

        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        while (true) {
          const { value, done } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })

          while (buffer.includes('\n\n')) {
            const boundary = buffer.indexOf('\n\n')
            const rawEvent = buffer.slice(0, boundary)
            buffer = buffer.slice(boundary + 2)

            if (!rawEvent.trim()) continue

            const data = rawEvent
              .split('\n')
              .filter((line) => line.startsWith('data:'))
              .map((line) => line.slice(5).trimStart())
              .join('\n')

            if (!data || data === '[DONE]') continue

            let payload
            try {
              payload = JSON.parse(data)
            } catch {
              continue
            }

            const deltaContent =
              payload?.choices?.[0]?.delta?.content ??
              payload?.choices?.[0]?.message?.content ??
              ''

            if (!deltaContent) continue

            const visible = stripper.push(deltaContent)
            if (visible) {
              emittedAnyChunk = true
              yield visible
            }
          }
        }

        const finalVisible = stripper.flush()
        if (finalVisible) {
          emittedAnyChunk = true
          yield finalVisible
        }

        if (!emittedAnyChunk) {
          throw new Error('MiniMax stream returned no visible content')
        }

        const durationMs = Date.now() - startedAt
        console.info(
          `[minimax-stream] model=${candidateModel} attempt=${attempt + 1} status=200 duration_ms=${durationMs}`
        )
        return
      } catch (error) {
        lastError = error

        if (emittedAnyChunk) {
          throw error
        }

        if (attempt < maxRetries) {
          await sleep(1500 * (attempt + 1))
          continue
        }

        if (candidateModel !== candidateModels.at(-1)) {
          break
        }
      } finally {
        clearTimeout(timeoutId)
      }
    }
  }

  throw lastError || new Error('MiniMax stream returned no usable response')
}
