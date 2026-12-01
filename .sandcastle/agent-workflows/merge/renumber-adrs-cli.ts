import { renumberClashingAdrs } from './renumber-adrs.ts'

for (const move of renumberClashingAdrs()) console.log(`Renumbered ${move}`)
