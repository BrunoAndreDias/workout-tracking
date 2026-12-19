export class FlowError extends Error {
  constructor(message, fix) {
    super(message)
    this.fix = fix
  }
}

export const exactly = (text) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
