// Small math helpers. No DOM here, so tests can import them in Node.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const sm = t => t * t * (3 - 2 * t); // smoothstep
