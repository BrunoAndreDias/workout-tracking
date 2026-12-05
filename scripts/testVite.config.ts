import base from '../vite.config.ts'
import { resetDbPath } from '../server/testReset.ts'

resetDbPath(process.env)

export default base
