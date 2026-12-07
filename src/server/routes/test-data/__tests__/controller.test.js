import * as cheerio from 'cheerio'

const BACKEND = 'http://localhost:3001'
const EXAMPLE_FACILITIES = [
  { nationalId: 'E119_160', facilityName: 'John Doe Bricks Ltd' }
]

// The submissions backend's answers, by "METHOD path".
function answerAs(answers) {
  return vi.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
    const [statusCode, body] = answers[
      `${options.method} ${url.replace(BACKEND, '')}`
    ] ?? [500, {}]
    return new Response(JSON.stringify(body), { status: statusCode })
  })
}

const EXAMPLE_ANSWER = {
  'GET /test-data/facilities/example': [200, EXAMPLE_FACILITIES]
}

describe('#testData', () => {
  let server

  afterEach(async () => {
    await server.stop({ timeout: 0 })
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  async function startServer(isTestDataEnabled) {
    vi.stubEnv('TEST_DATA_ENABLED', isTestDataEnabled)
    vi.resetModules() // The config reads TEST_DATA_ENABLED when it loads.
    const { createServer } = await import('#/server/server.js')
    server = await createServer()
    await server.initialize()
  } // Opens the page, then sends a form from it with its crumb and cookies.

  async function submit(url, fields) {
    const page = await server.inject({ method: 'GET', url: '/test-data' })
    const crumb = cheerio.load(page.payload)('input[name="crumb"]').val()
    return server.inject({
      method: 'POST',
      url,
      headers: { cookie: cookiesFrom(page) },
      payload: { ...fields, crumb }
    })
  } // The page after a redirect, with the session cookie that holds the message.

  function followRedirect(response) {
    return server.inject({
      method: 'GET',
      url: response.headers.location,
      headers: { cookie: cookiesFrom(response) }
    })
  }

  describe('When switched on', () => {
    beforeEach(async () => {
      await startServer('true')
    })

    test('Should start the text box with the 8 test facilities', async () => {
      answerAs(EXAMPLE_ANSWER)

      const response = await server.inject({ method: 'GET', url: '/test-data' })

      expect(response.statusCode).toBe(200)
      const $ = cheerio.load(response.payload)
      expect(JSON.parse($('#facilitiesJson').text())).toEqual(
        EXAMPLE_FACILITIES
      )
      expect($('title').text()).toContain('Test data')
    })

    test('Should save the facilities and say how many', async () => {
      const fetch = answerAs({
        ...EXAMPLE_ANSWER,
        'POST /test-data/facilities': [200, { inserted: 1, replaced: 0 }]
      })

      const response = await submit('/test-data/facilities', {
        facilitiesJson: JSON.stringify(EXAMPLE_FACILITIES)
      })

      expect(response.statusCode).toBe(302)
      expect(fetch).toHaveBeenCalledWith(
        `${BACKEND}/test-data/facilities`,
        expect.objectContaining({ body: JSON.stringify(EXAMPLE_FACILITIES) })
      )
      const page = await followRedirect(response)
      expect(page.payload).toContain('Facilities saved: 1 added, 0 replaced')
    })

    test.each([
      ['not JSON', 'not json'],
      ['JSON that is not a list', '{"nationalId":"E119_160"}']
    ])(
      'Should keep what was typed and say why, for %s',
      async (_name, facilitiesJson) => {
        const fetch = answerAs(EXAMPLE_ANSWER)

        const response = await submit('/test-data/facilities', {
          facilitiesJson
        })

        expect(response.statusCode).toBe(400)
        const $ = cheerio.load(response.payload)
        expect($('.govuk-error-summary').text()).toContain(
          'Enter the facilities as a JSON list, in square brackets'
        )
        expect($('#facilitiesJson').text()).toBe(facilitiesJson)
        expect($('title').text()).toContain('Error: Test data')
        expect(fetch).not.toHaveBeenCalledWith(
          `${BACKEND}/test-data/facilities`,
          expect.anything()
        )
      }
    )

    test("Should show the backend's reason when it refuses the facilities", async () => {
      answerAs({
        ...EXAMPLE_ANSWER,
        'POST /test-data/facilities': [
          400,
          { message: '"[0].internalFacilityId" is required' }
        ]
      })

      const response = await submit('/test-data/facilities', {
        facilitiesJson: JSON.stringify(EXAMPLE_FACILITIES)
      })

      expect(response.statusCode).toBe(400)
      const $ = cheerio.load(response.payload)
      expect($('.govuk-error-summary a').attr('href')).toBe('#facilitiesJson')
      expect($('.govuk-error-summary').text()).toContain(
        '"[0].internalFacilityId" is required'
      )
    })

    test('Should save a reporting year and say so', async () => {
      const fetch = answerAs({
        ...EXAMPLE_ANSWER,
        'POST /test-data/reporting-years': [200, { inserted: 1, replaced: 0 }]
      })

      const response = await submit('/test-data/reporting-years', {
        reportingYear: '2025',
        status: 'open'
      })

      expect(response.statusCode).toBe(302)
      expect(fetch).toHaveBeenCalledWith(
        `${BACKEND}/test-data/reporting-years`,
        expect.objectContaining({
          body: JSON.stringify({ reportingYear: '2025', status: 'open' })
        })
      )
      const page = await followRedirect(response)
      expect(page.payload).toContain('Reporting year 2025 saved as open')
    })

    test.each([
      [['status'], '#status'],
      [undefined, '#reportingYear']
    ])(
      "Should link the backend's reason to the field it names (%s)",
      async (keys, href) => {
        answerAs({
          ...EXAMPLE_ANSWER,
          'POST /test-data/reporting-years': [
            400,
            { message: 'Refused', validation: keys && { keys } }
          ]
        })

        const response = await submit('/test-data/reporting-years', {
          reportingYear: '2025'
        })

        expect(response.statusCode).toBe(400)
        const $ = cheerio.load(response.payload)
        expect($('.govuk-error-summary a').attr('href')).toBe(href)
        expect($('#reportingYear').val()).toBe('2025')
      }
    )

    test('Should remove the test data and say how much', async () => {
      const fetch = answerAs({
        ...EXAMPLE_ANSWER,
        'DELETE /test-data': [
          200,
          { facilitiesRemoved: 8, reportingYearsRemoved: 1 }
        ]
      })

      const response = await submit('/test-data/remove', {})

      expect(response.statusCode).toBe(302)
      expect(fetch).toHaveBeenCalledWith(
        `${BACKEND}/test-data`,
        expect.objectContaining({ method: 'DELETE' })
      )
      const page = await followRedirect(response)
      expect(page.payload).toContain(
        'Removed 8 test facilities and 1 reporting years'
      )
    })

    test('Should show the error page when the backend fails', async () => {
      answerAs({})

      const response = await server.inject({ method: 'GET', url: '/test-data' })

      expect(response.statusCode).toBe(500)
    })
  })

  describe('When switched off', () => {
    beforeEach(async () => {
      await startServer('false')
    })

    test('Should not have the page', async () => {
      const response = await server.inject({ method: 'GET', url: '/test-data' })

      expect(response.statusCode).toBe(404)
    })
  })
})

// The cookies a response set, ready to send back.
function cookiesFrom(response) {
  return (response.headers['set-cookie'] ?? [])
    .map((cookie) => cookie.split(';')[0])
    .join('; ')
}
