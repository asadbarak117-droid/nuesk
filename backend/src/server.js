import { app } from './app.js'
import { env } from './config/env.js'
import { connectDatabase, disconnectDatabase } from './config/database.js'

await connectDatabase()
const server = app.listen(env.port, '0.0.0.0', () => console.log(`Nusuk backend listening on port ${env.port}`))
async function shutdown() { server.close(async () => { await disconnectDatabase(); process.exit(0) }) }
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
