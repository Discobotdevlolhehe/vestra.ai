import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { app } from '../src/index.js'

describe('GET /api/health', () => {
  it('returns service health', async () => {
    const response = await request(app).get('/api/health')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      status: 'ok',
      service: 'vestra.ai-api',
    })
  })
})

describe('Protected milestone routes', () => {
  it('requires authentication for wardrobe access', async () => {
    const response = await request(app).get('/api/wardrobe')

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ error: 'Authentication required' })
  })

  it('requires authentication for weekly plan access', async () => {
    const response = await request(app).get('/api/outfits')

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ error: 'Authentication required' })
  })

  it('requires authentication for Gemini chat', async () => {
    const response = await request(app).post('/api/chat').send({
      message: 'Suggest a casual outfit',
    })

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ error: 'Authentication required' })
  })

  it('requires authentication for purchase recommendations', async () => {
    const response = await request(app).get('/api/recommendations/purchases')

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ error: 'Authentication required' })
  })

  it('requires authentication for notification preferences', async () => {
    const response = await request(app).get('/api/notifications/preferences')

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ error: 'Authentication required' })
  })

  it('requires authentication for account export', async () => {
    const response = await request(app).get('/api/account/export')

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ error: 'Authentication required' })
  })
})
