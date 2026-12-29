import { describe, expect, it } from 'vitest';
// @ts-expect-error Native static JavaScript intentionally bypasses the app bundler.
import { createCloth, solveLeg } from '../../public/campus/simulation.js';
describe('campus physical animation', () => {
  it('pins the flag hoist while the free edge responds to wind and gravity', () => {
    const cloth = createCloth();
    for (let i = 0; i < 180; i++) cloth.step(1 / 60, 1);
    for (let row = 0; row <= cloth.rows; row++) {
      const index = row * (cloth.columns + 1) * 3;
      expect(Array.from(cloth.positions.slice(index, index + 3))).toEqual(Array.from(cloth.rest.slice(index, index + 3)));
    }
    expect(Math.abs(cloth.positions[cloth.columns * 3 + 2])).toBeGreaterThan(.01);
    expect(Array.from(cloth.positions).every(Number.isFinite)).toBe(true);
  });
  it('solves a foot target rather than independently swinging the joints', () => {
    const {hip, knee} = solveLeg(.15,.8);
    expect(-.43*Math.sin(hip)-.47*Math.sin(hip+knee)).toBeCloseTo(.15,5);
    expect(.43*Math.cos(hip)+.47*Math.cos(hip+knee)).toBeCloseTo(.8,5);
  });
  it('clamps unreachable foot targets without invalid joint rotations', () => {
    const result=solveLeg(0,8);
    expect(Number.isFinite(result.hip)).toBe(true);
    expect(Number.isFinite(result.knee)).toBe(true);
    expect(.43*Math.cos(result.hip)+.47*Math.cos(result.hip+result.knee)).toBeLessThanOrEqual(.9);
  });
});
