// Skywalk 3D film, format "360": where in one eye's half of the frame a direction is stored (film/FORMAT.md). GLSL ES 1.00 and 3.00, needs highp.
// d = direction in viewer space, any length: +x right, +y up, +z front. Result 0..1, x from the left, y from the TOP of that half.
// Whole frame: left eye u = r.x * .5, right eye u = r.x * .5 + .5. No mipmaps, linear filter.
vec2 atlas(vec3 d) {
  vec3 a = abs(d);
  vec2 p;
  if (a.y >= max(a.x, a.z)) {          // up and down
    p = d.xz / a.y; p *= (4. - abs(p)) / 3.;
    float w = .125 * (1. - p.y * p.y) - p.y + 1.;
    p = vec2(1504. + 412. * p.x, d.y > 0. ? 540. - 268. * w : 548. + 268. * w);
  } else if (d.z >= a.x) {             // front
    p = d.xy / d.z; p *= (4. - abs(p)) / 3.;
    p = 544. + vec2(540., -540.) * p;
  } else if (a.z >= a.x) {             // back
    p = vec2(-d.x, d.y) / a.z; p *= (4. - abs(p)) / 3.;
    p = vec2(960. + 256. * p.x, 1624. - 532. * p.y);
  } else {                             // right and left: a little finer towards the front
    p = vec2(-d.z, d.y) / a.x; p *= (4. - abs(p)) / 3.;
    float x = 354. + 350. * (p.x + .134 * (1. - p.x * p.x));
    p = vec2(d.x > 0. ? x : 1920. - x, 1624. - 532. * p.y);
  }
  return p / vec2(1920., 2160.);
}
