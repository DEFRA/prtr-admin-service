/**
 * TEMPORARY: remove the whole test-data folder once the real facilities load
 * from S3 in test.
 *
 * The submissions backend's test data. Its /test-data endpoints exist only
 * where the backend has TEST_DATA_ENABLED too.
 */
import { callSubmissionsBackend } from '#/server/common/helpers/submissions-backend.js'
// The 8 test facilities the page starts with.
export async function getExampleFacilities() {
  const { body } = await callSubmissionsBackend(
    'GET',
    '/test-data/facilities/example'
  )
  return body
}
// Returns `{ statusCode, body }`: a 400's body has the backend's reason.
export function saveTestFacilities(facilities) {
  return callSubmissionsBackend('POST', '/test-data/facilities', facilities)
}
// Returns `{ statusCode, body }`: a 400's body has the backend's reason.
export function saveTestReportingYear({ reportingYear, status }) {
  return callSubmissionsBackend('POST', '/test-data/reporting-years', {
    reportingYear,
    status
  })
}
export async function removeTestData() {
  const { body } = await callSubmissionsBackend('DELETE', '/test-data')
  return body
}
