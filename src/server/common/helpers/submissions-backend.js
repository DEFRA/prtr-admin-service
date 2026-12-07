import { withTraceId } from '@defra/hapi-tracing'
import { config } from '#/config/config.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
const TIMEOUT_MS = 10_000
/**
 * Calls the PRTR submissions backend, passing on the CDP request ID so one
 * click can be followed in both services' logs. Returns `{ statusCode, body }`.
 * A 400 comes back to the caller, which shows the backend's reason; any other
 * failure throws, so the person sees the error page.
 */
export async function callSubmissionsBackend(method, path, body) {
  const headers =
    body === undefined ? {} : { 'content-type': 'application/json' }
  const response = await fetch(
    `${config.get('submissionsBackendUrl')}${path}`,
    {
      method,
      headers: withTraceId(config.get('tracing.header'), headers),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    }
  )
  if (!response.ok && response.status !== statusCodes.badRequest) {
    throw new Error(
      `Submissions backend ${method} ${path} answered ${response.status}`
    )
  }
  return { statusCode: response.status, body: await response.json() }
}
