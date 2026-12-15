import base from '../vite.config.ts'
import { serverConfig } from '../server/env.ts'
import { resetDbPath } from '../server/testReset.ts'

resetDbPath(serverConfig(process.env))

export default base
