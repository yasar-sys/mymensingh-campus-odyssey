/* Deterministic, dependency-free cloth, two-link IK and spatial checks. */
// Separating-axis test: keep the entire rotated shop/awning off every road.
export function roadFootprintClear(x, z, width, depth, yaw, roads, margin = 1) {
  const shopAxes = [[Math.cos(yaw), -Math.sin(yaw)], [Math.sin(yaw), Math.cos(yaw)]];
  const shopHalf = [width / 2, depth / 2];
  return roads.every(([a, b, c, d, halfWidth]) => {
    const length = Math.hypot(c - a, d - b);
    if (!length) return true;
    const roadAxes = [[(c - a) / length, (d - b) / length], [-(d - b) / length, (c - a) / length]];
    // path() extends each road segment by 0.3 times its full width.
    const roadHalf = [length / 2 + halfWidth * .6, halfWidth];
    const dx = x - (a + c) / 2, dz = z - (b + d) / 2;
    return [...shopAxes, ...roadAxes].some(([ux, uz]) => {
      const project = (axes, half) => axes.reduce((sum, axis, i) => sum + half[i] * Math.abs(axis[0] * ux + axis[1] * uz), 0);
      return Math.abs(dx * ux + dz * uz) > project(shopAxes, shopHalf) + project(roadAxes, roadHalf) + margin;
    });
  });
}
export function footprintPolygonClear(x, z, width, depth, yaw, polygon, margin = 1) {
  // Transform the road polygon into the shop's local frame, then test its
  // edges against the expanded rectangle as zero-width road segments.
  const co = Math.cos(yaw), si = Math.sin(yaw);
  const local = polygon.map(([px, pz]) => [(px-x)*co-(pz-z)*si, (px-x)*si+(pz-z)*co]);
  let inside = false;
  for (let i=0,j=local.length-1;i<local.length;j=i++) {
    const [a,b]=local[i], [c,d]=local[j];
    if ((b>0)!==(d>0) && 0<(c-a)*(-b)/(d-b)+a) inside=!inside;
  }
  if (inside) return false;
  return roadFootprintClear(0,0,width,depth,0,local.map(([a,b],i)=>[a,b,...local[(i+1)%local.length],0]),margin);
}
export function solveLeg(forward, drop, upper = .43, lower = .47) {
  const distance = Math.max(.001, Math.min(Math.hypot(forward, drop), upper + lower - .0001));
  const knee = Math.acos(Math.max(-1, Math.min(1, (distance * distance - upper * upper - lower * lower) / (2 * upper * lower))));
  const hip = Math.atan2(-forward, drop) - Math.atan2(lower * Math.sin(knee), upper + lower * Math.cos(knee));
  return { hip, knee };
}
export function createCloth(width = 3.5, height = 2.1, columns = 12, rows = 8) {
  const count = (columns + 1) * (rows + 1), positions = new Float32Array(count * 3), previous = new Float32Array(count * 3), rest = new Float32Array(count * 3), links = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= columns; x++) {
    const i = y * (columns + 1) + x;
    positions.set([x * width / columns, height / 2 - y * height / rows, 0], i * 3);
    if (x) links.push([i - 1, i, width / columns]);
    if (y) links.push([i - columns - 1, i, height / rows]);
    if (x && y) links.push([i - columns - 2, i, Math.hypot(width / columns, height / rows)]);
  }
  previous.set(positions); rest.set(positions); let accumulator = 0, time = 0;
  const pinned = i => i % (columns + 1) === 0;
  function step(dt, wind = 1) {
    accumulator += Math.max(0, Math.min(dt, .05));
    while (accumulator >= 1 / 60) {
      accumulator -= 1 / 60; time += 1 / 60;
      for (let i = 0; i < count; i++) {
        const j = i * 3;
        if (pinned(i)) continue;
        for (let a = 0; a < 3; a++) {
          const p = positions[j + a], force = a === 1 ? -2.2 : a === 0 ? 7 * wind : wind * (10 + 5 * Math.sin(time * 2.8 + rest[j] * 2 + rest[j + 1]));
          positions[j + a] += (p - previous[j + a]) * .97 + force / 3600; previous[j + a] = p;
        }
      }
      for (let pass = 0; pass < 5; pass++) for (const [a, b, length] of links) {
        const aj = a * 3, bj = b * 3, dx = positions[bj] - positions[aj], dy = positions[bj + 1] - positions[aj + 1], dz = positions[bj + 2] - positions[aj + 2];
        const d = Math.hypot(dx, dy, dz), k = (d - length) / Math.max(d, .00001) / (pinned(a) || pinned(b) ? 1 : 2);
        for (let axis = 0; axis < 3; axis++) {
          const correction = [dx, dy, dz][axis] * k;
          if (!pinned(a)) positions[aj + axis] += correction;
          if (!pinned(b)) positions[bj + axis] -= correction;
        }
      }
      for (let i = 0; i < count; i++) if (pinned(i)) { positions.set(rest.subarray(i * 3, i * 3 + 3), i * 3); previous.set(rest.subarray(i * 3, i * 3 + 3), i * 3); }
    }
    return positions;
  }
  return { positions, rest, step, columns, rows };
}
