/**
 * TEMPORARY: remove the whole test-data folder once the real facilities load
 * from S3 in test.
 *
 * The Test data page: testers load the submissions backend's test facilities
 * and reporting years, and remove them, without Swagger.
 */
import { statusCodes } from '#/server/common/constants/status-codes.js'
import {
  getExampleFacilities,
  removeTestData,
  saveTestFacilities,
  saveTestReportingYear
} from './service.js'
export const TEST_DATA_PATH = '/test-data'
const VIEW = 'test-data/index'
// The flash message shown once after a save or a removal.
const SAVED_MESSAGE = 'savedMessage'
export const testDataController = {
  handler(request, h) {
    return showPage(h, { savedMessage: request.yar.flash(SAVED_MESSAGE)[0] })
  }
}
export const saveFacilitiesController = {
  async handler(request, h) {
    const { facilitiesJson } = request.payload
    const facilities = parseJsonList(facilitiesJson)
    if (!facilities) {
      return showError(h, { facilitiesJson }, 'facilitiesJson', NOT_A_LIST)
    }
    const { statusCode, body } = await saveTestFacilities(facilities)
    if (statusCode === statusCodes.badRequest) {
      return showError(h, { facilitiesJson }, 'facilitiesJson', body.message)
    }
    request.yar.flash(
      SAVED_MESSAGE,
      `Facilities saved: ${body.inserted} added, ${body.replaced} replaced`
    )
    return h.redirect(TEST_DATA_PATH)
  }
}
export const saveReportingYearController = {
  async handler(request, h) {
    const { reportingYear, status } = request.payload
    const { statusCode, body } = await saveTestReportingYear({
      reportingYear,
      status
    })
    if (statusCode === statusCodes.badRequest) {
      // The backend names the field it refused: reportingYear or status.
      const field = body.validation?.keys?.[0] ?? 'reportingYear'
      return showError(h, { reportingYear, status }, field, body.message)
    }
    request.yar.flash(
      SAVED_MESSAGE,
      `Reporting year ${reportingYear} saved as ${status}`
    )
    return h.redirect(TEST_DATA_PATH)
  }
}
export const removeTestDataController = {
  async handler(request, h) {
    const { facilitiesRemoved, reportingYearsRemoved } = await removeTestData()
    request.yar.flash(
      SAVED_MESSAGE,
      `Removed ${facilitiesRemoved} test facilities and ${reportingYearsRemoved} reporting years`
    )
    return h.redirect(TEST_DATA_PATH)
  }
}
const NOT_A_LIST = 'Enter the facilities as a JSON list, in square brackets'
/**
The page. `values` keeps what the person typed when a save fails; the text
box starts with the 8 test facilities otherwise.
*/
async function showPage(h, { values = {}, error, savedMessage } = {}) {
  const facilitiesJson =
    values.facilitiesJson ??
    JSON.stringify(await getExampleFacilities(), null, 2)
  return h.view(VIEW, {
    pageTitle: error ? 'Error: Test data' : 'Test data',
    facilitiesJson,
    reportingYear: values.reportingYear,
    status: values.status,
    error,
    savedMessage
  })
}
async function showError(h, values, field, text) {
  const page = await showPage(h, { values, error: { field, text } })
  return page.code(statusCodes.badRequest)
}
// The text box's JSON, or null when it isn't a list.
function parseJsonList(text) {
  try {
    const value = JSON.parse(text)
    return Array.isArray(value) ? value : null
  } catch {
    return null
  }
}
