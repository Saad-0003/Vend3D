/** Each coordinate drives one rest-relative deformation sculpted in Blender. */
export const clothModes = ["Drape", "Hem", "Sleeves", "Ripple"] as const;

function spring() {
  return { position: 0, velocity: 0 };
}

export function createShirtMotion() {
  return {
    yaw: 0, pitch: 0, ready: false, time: 0,
    Drape: spring(), Hem: spring(), Sleeves: spring(), Ripple: spring(),
  };
}

type ShirtMotion = ReturnType<typeof createShirtMotion>;

function integrate(s: ReturnType<typeof spring>, target: number, stiffness: number, damping: number, dt: number) {
  const force = stiffness * (target - s.position) - damping * s.velocity;
  s.velocity += force * dt;
  s.position += s.velocity * dt;
  if (Math.abs(s.position) > 1) {
    s.position = Math.sign(s.position);
    s.velocity = 0;
  }
}

/** Camera motion is the inverse of turning the garment. The hem trails the chest. */
export function advanceShirtMotion(
  state: ShirtMotion, yaw: number, pitch: number, delta: number, enabled: boolean,
) {
  if (!enabled) {
    state.ready = false;
    for (const key of clothModes) state[key].position = state[key].velocity = 0;
    return;
  }

  const tracking = state.ready && delta > 0 && delta < 0.25;
  const angle = yaw - state.yaw;
  const turn = tracking ? Math.atan2(Math.sin(angle), Math.cos(angle)) / delta : 0;
  const tilt = tracking ? (pitch - state.pitch) / delta : 0;
  state.yaw = yaw;
  state.pitch = pitch;
  state.ready = true;

  // Bound the impulse from fast flicks and integrate in small steps on slow devices.
  const drag = Math.tanh(turn * 0.42);
  const vertical = Math.tanh(tilt * 0.66);
  const elapsed = Math.min(delta, 0.1);
  const steps = Math.max(1, Math.ceil(elapsed * 120));
  const dt = elapsed / steps;
  for (let i = 0; i < steps; i++) {
    state.time += dt;
    const t = state.time;
    const air = Math.sin(t * 1.68) + 0.38 * Math.sin(t * 2.73);
    integrate(state.Drape, 0.77 * drag + 0.09 * air, 98, 8.5, dt);
    integrate(state.Hem, 0.62 * state.Drape.position + 0.17 * Math.sin(t * 1.41) + 0.19 * vertical, 56, 6.2, dt);
    integrate(state.Sleeves, 0.79 * drag + 0.23 * vertical + 0.08 * Math.sin(t * 2.16), 155, 10, dt);
    const lag = state.Drape.position - state.Hem.position;
    integrate(state.Ripple, 0.71 * lag + 0.42 * vertical + 0.18 * Math.sin(t * 2.83), 121, 7, dt);
  }
}
