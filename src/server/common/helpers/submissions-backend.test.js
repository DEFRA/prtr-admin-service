import { callSubmissionsBackend } from '#/server/common/helpers/submissions-backend.js'

const BACKEND = 'http://localhost:3001'

describe('#callSubmissionsBackend', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function answerWith(statusCode, body) {
    return vi
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify(body), { status: statusCode })
      )
  }

  test('Should send a body as JSON and give back the answer', async () => {
    const fetch = answerWith(200, { inserted: 1 })

    const answer = await callSubmissionsBackend(
      'POST',
      '/test-data/facilities',
      [{ nationalId: 'E119_160' }]
    )

    expect(answer).toEqual({ statusCode: 200, body: { inserted: 1 } })
    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe(`${BACKEND}/test-data/facilities`)
    expect(options).toMatchObject({
      method: 'POST',
      body: JSON.stringify([{ nationalId: 'E119_160' }])
    })
    expect(options.headers['content-type']).toBe('application/json')
  })

  test('Should send no body or content type when there is nothing to send', async () => {
    const fetch = answerWith(200, [])

    await callSubmissionsBackend('GET', '/test-data/facilities/example')

    const [, options] = fetch.mock.calls[0]
    expect(options.body).toBeUndefined()
    expect(options.headers['content-type']).toBeUndefined()
  })

  test("Should give back a 400, so the page can show the backend's reason", async () => {
    answerWith(400, { message: '"status" is required' })

    const answer = await callSubmissionsBackend(
      'POST',
      '/test-data/reporting-years',
      {}
    )

    expect(answer).toEqual({
      statusCode: 400,
      body: { message: '"status" is required' }
    })
  })

  test.each([404, 500, 503])(
    'Should throw when the backend answers %s',
    async (statusCode) => {
      answerWith(statusCode, {})

      await expect(
        callSubmissionsBackend('DELETE', '/test-data')
      ).rejects.toThrow(
        `Submissions backend DELETE /test-data answered ${statusCode}`
      )
    }
  )
})
