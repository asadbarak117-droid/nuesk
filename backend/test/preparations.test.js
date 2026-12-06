import test from 'node:test'
import assert from 'node:assert/strict'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import request from 'supertest'

process.env.NODE_ENV = 'test'
process.env.PORT = '5001'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/nusuk_test'
process.env.JWT_SECRET = 'test-secret-at-least-32-characters-long'
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.BCRYPT_ROUNDS = '10'

const { app } = await import('../src/app.js')

let mongo

test.before(async () => {
  mongo = await MongoMemoryServer.create()
  await mongoose.connect(mongo.getUri())
})

test.after(async () => {
  await mongoose.disconnect()
  await mongo?.stop()
})

test('preparations require authentication and are returned newest first', async () => {
  const unauthenticated = await request(app).get('/api/preparations')
  assert.equal(unauthenticated.status, 401)

  const registration = await request(app).post('/api/auth/register').send({
    name: 'Test User',
    email: 'preparation-test@example.com',
    password: 'secure-password',
  })
  assert.equal(registration.status, 201)

  const headers = { Authorization: `Bearer ${registration.body.token}` }
  const first = await request(app)
    .post('/api/groups/prepare')
    .set(headers)
    .send({
      sourceTabId: '12',
      targetTime: null,
      groups: [{ groupKey: 'first', number: '101', name: 'First group' }],
    })
  assert.equal(first.status, 201)

  const second = await request(app)
    .post('/api/groups/prepare')
    .set(headers)
    .send({
      sourceTabId: '12',
      targetTime: null,
      groups: [
        { groupKey: 'second', number: '202', name: 'Second group' },
        { groupKey: 'third', number: '303', name: 'Third group' },
      ],
    })
  assert.equal(second.status, 201)

  const result = await request(app).get('/api/preparations').set(headers)
  assert.equal(result.status, 200)
  assert.equal(result.body.preparations.length, 2)
  assert.equal(result.body.preparations[0].groups[0].groupKey, 'second')
  assert.equal(result.body.preparations[1].groups[0].groupKey, 'first')
})
