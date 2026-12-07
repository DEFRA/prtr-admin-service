import {
  removeTestDataController,
  saveFacilitiesController,
  saveReportingYearController,
  testDataController,
  TEST_DATA_PATH
} from './controller.js'
/**
 * TEMPORARY: the Test data page. Registered in src/server/plugins/router.js
 * only when TEST_DATA_ENABLED is true, which the app refuses in prod.
 */
export const testData = {
  plugin: {
    name: 'test-data',
    register(server) {
      server.route([
        { method: 'GET', path: TEST_DATA_PATH, ...testDataController },
        {
          method: 'POST',
          path: `${TEST_DATA_PATH}/facilities`,
          ...saveFacilitiesController
        },
        {
          method: 'POST',
          path: `${TEST_DATA_PATH}/reporting-years`,
          ...saveReportingYearController
        },
        {
          method: 'POST',
          path: `${TEST_DATA_PATH}/remove`,
          ...removeTestDataController
        }
      ])
    }
  }
}
