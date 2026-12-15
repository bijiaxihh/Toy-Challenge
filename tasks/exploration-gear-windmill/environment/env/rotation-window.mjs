// A slip ends the coherent rotation window; later coupled motion can start anew.
export function rotationWindow(tolerance = .35) {
  let start = [0, 0, 0], progress = [0, 0, 0], engaged = false, completed = false;
  const coherent = p => Math.abs(p[0] - p[2]) < tolerance && Math.abs(p[0] + p[1]) < tolerance;
  return {
    update(turns, coupled) {
      progress = turns.map((angle, i) => angle - start[i]);
      if (!coupled || !engaged || !coherent(progress)) {
        start = [...turns];
        progress = [0, 0, 0];
      }
      engaged = coupled;
      // A completed physical event remains true after a later reversal or slip.
      // Only one coherent, engaged window may earn it; partial windows never add.
      if (engaged && Math.abs(progress[0]) >= 2 * Math.PI &&
          Math.abs(progress[2]) >= 2 * Math.PI && coherent(progress)) completed = true;
    },
    get progress() { return [...progress]; },
    get complete() {
      return completed;
    },
  };
}
