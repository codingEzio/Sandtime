// Sandtime lifespan arithmetic · GPL-3.0-only.

/** @param {number} age @param {number} target Both values are in years. */
export function lifespanReading(age, target) {
  const difference = target - age;
  return {
    progress: Math.min(1, Math.max(0, age / target)),
    remaining: Math.max(0, difference),
    beyond: Math.max(0, -difference),
  };
}
