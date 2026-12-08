/** One audio context per mounted app shell; unlocked by a click/key press, never by polling. */
export class ReminderChime {
  private context: AudioContext | null = null
  private disposed = false

  async unlock() {
    if (this.disposed || !window.AudioContext) return false
    try {
      this.context ??= new AudioContext()
      await this.context.resume()
      return !this.disposed && this.context.state === "running"
    } catch { return false }
  }
  play() {
    const context = this.context
    if (this.disposed || !context || context.state !== "running") return
    for (const [index, frequency] of [784, 988, 1175, 988].entries()) {
      const start = context.currentTime + index * 0.22
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(0.1, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.22)
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
    }
  }
  dispose() {
    this.disposed = true
    if (this.context && this.context.state !== "closed") void this.context.close().catch(() => {})
  }
}

