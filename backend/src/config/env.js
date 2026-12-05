import 'dotenv/config'

const nodeEnv = process.env.NODE_ENV ?? 'development'

function required(name, fallback) {
  const value = process.env[name] ?? fallback
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

const jwtSecret = required('JWT_SECRET')
if (jwtSecret.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters')

const port = Number(process.env.PORT ?? 5000)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port')

const bcryptRounds = Number(process.env.BCRYPT_ROUNDS ?? 12)
if (!Number.isInteger(bcryptRounds) || bcryptRounds < 10 || bcryptRounds > 15) throw new Error('BCRYPT_ROUNDS must be between 10 and 15')

const clientUrl = required('CLIENT_URL', nodeEnv === 'production' ? undefined : 'http://localhost:5173')
const extensionOrigin = process.env.EXTENSION_ORIGIN?.trim() || ''

for (const origin of [clientUrl, ...(extensionOrigin ? [extensionOrigin] : [])]) {
  const parsed = new URL(origin)
  if (parsed.origin !== origin) throw new Error(`CORS origins must be exact origins: ${origin}`)
}

export const env = Object.freeze({
  port,
  nodeEnv,
  mongoUri: required('MONGODB_URI'),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1h',
  bcryptRounds,
  corsOrigins: [clientUrl, ...(extensionOrigin ? [extensionOrigin] : [])],
})
