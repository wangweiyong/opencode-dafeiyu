export const minute = 60_000
export const intervals = [0, 30, 45, 60, 90, 120] as const

// Count time while the pet is awake. A missed hour during sleep never becomes an overdue reminder.
export function companionClock(interval: number) {
  let awake = true
  let previous = Date.now()
  let elapsed = 0
  return {
    sample() {
      const now = Date.now()
      const delta = now - previous
      previous = now
      if (!awake || delta < 0 || delta > 2 * minute) {
        elapsed = 0
        return 0
      }
      elapsed += delta
      return delta
    },
    pause(value: boolean) {
      awake = !value
      elapsed = 0
      previous = Date.now()
    },
    configure(value: number) {
      interval = value
      elapsed = 0
    },
    get due() {
      const hour = new Date().getHours()
      return awake && interval > 0 && elapsed >= interval * minute && hour >= 8 && hour < 22
    },
    take(busy: boolean) {
      if (!this.due || busy) return false
      elapsed = 0
      return true
    },
  }
}
