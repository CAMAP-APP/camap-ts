/** Limits the calls of this process, all callers together, by windows of time. */
export class RateLimiter {
  private count = 0;
  private windowEnd = 0;

  constructor(private readonly maxCalls: number, private readonly windowDuration: number) {}

  tryAcquire(): boolean {
    if (Date.now() >= this.windowEnd) {
      this.count = 0;
      this.windowEnd = Date.now() + this.windowDuration;
    }
    this.count += 1;
    return this.count <= this.maxCalls;
  }
}
