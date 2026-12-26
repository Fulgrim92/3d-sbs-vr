// Cloth for men_*.py: position based, fixed topology. ./men_sim STATIC < frames > positions. Mode 0 free, 1 pinned to its target, 2 "wrinkle mesh" (stays near its target, may lift off outwards).
#include "msh.h"
typedef uint32_t U; struct Ed { U a, b; float l, k; };
int main(int c, char** v) {
  FILE* h = fopen(v[1], "rb"); U H[5]; if (!h || fread(H, 4, 5, h) != 5) return 1; U n = H[0], ne = H[1], nt = H[2], nc = H[3], sub = H[4]; auto rd = [&](void* p, size_t s) { if (s && fread(p, 1, s, h) != s) exit(2); };
  std::vector<V> x(n), y(n), T(n), T0(n), T1(n), N(n), Fn(n), vel(n, V{0, 0, 0}); std::vector<Ed> e(ne); std::vector<U> tri(nt * 3); std::vector<uint8_t> mode(n), side(n); std::vector<float> hi(n), rt(n), fl(n), ph(n), rel(n), inf(n);
  rd(x.data(), n * 12); rd(mode.data(), n); rd(hi.data(), n * 4); rd(rt.data(), n * 4); rd(fl.data(), n * 4); rd(ph.data(), n * 4); rd(rel.data(), n * 4); rd(inf.data(), n * 4); rd(e.data(), ne * 16); rd(tri.data(), nt * 12); fclose(h);
  struct Cap { V a, b; float r, s; }; std::vector<Cap> C0(nc), C1(nc), C(nc); struct Fr { float dt, t, press, grav, flut; V wind; float damp; U steps; } F; bool first = true; std::vector<float> W(n);
  while (fread(&F, sizeof F, 1, stdin) == 1) {
    std::swap(T0, T1); std::swap(C0, C1); if (fread(T1.data(), 12, n, stdin) != n) break; if (nc && fread(C1.data(), sizeof(Cap), nc, stdin) != nc) break; if (first) { T0 = T1; C0 = C1; first = false; for (U i = 0; i < n; i++) if (mode[i]) x[i] = T1[i]; }
    float dt = F.dt / F.steps; for (U s = 1; s <= F.steps; s++) { float u = (float)s / F.steps, t = F.t - F.dt + u * F.dt; for (U i = 0; i < n; i++) T[i] = mix(T0[i], T1[i], u); for (U i = 0; i < nc; i++) { C[i].a = mix(C0[i].a, C1[i].a, u); C[i].b = mix(C0[i].b, C1[i].b, u); C[i].r = mix(C0[i].r, C1[i].r, u); C[i].s = mix(C0[i].s, C1[i].s, u); }
      std::fill(N.begin(), N.end(), V{0, 0, 0}); std::fill(Fn.begin(), Fn.end(), V{0, 0, 0}); for (U k = 0; k < nt; k++) { U* q = &tri[k * 3]; V m = cross(x[q[1]] - x[q[0]], x[q[2]] - x[q[0]]) ; for (int j = 0; j < 3; j++) Fn[q[j]] = Fn[q[j]] + m; if (mode[q[0]] == 2) { m = cross(T[q[1]] - T[q[0]], T[q[2]] - T[q[0]]); for (int j = 0; j < 3; j++) N[q[j]] = N[q[j]] + m; } }
      for (U i = 0; i < n; i++) { N[i] = norm(N[i]); bool pin = mode[i] == 1 && t < rel[i]; W[i] = pin ? 0 : 1; y[i] = x[i]; if (pin) { x[i] = T[i]; continue; } V m = norm(Fn[i]); float gust = std::sin(6.2832f * (ph[i] - 2.1f * t)) + .6f * std::sin(6.2832f * (1.7f * ph[i] - 3.7f * t + .3f)); V a = V{0, -9.8f * F.grav, 0} + m * (inf[i] * F.press + fl[i] * F.flut * gust); V rw = F.wind - vel[i]; a = a + m * (dot(m, rw) * 2.0f * (mode[i] == 2 ? .3f : 1.f)); vel[i] = vel[i] * std::max(0.f, 1 - F.damp * dt) + a * dt; float vl = len(vel[i]); if (vl > 12) vel[i] = vel[i] * (12 / vl); x[i] = x[i] + vel[i] * dt; }
      for (U it = 0; it < sub; it++) {
        for (Ed& q : e) { float wa = W[q.a], wb = W[q.b], ws = wa + wb; if (ws == 0) continue; V d = x[q.b] - x[q.a]; float l = len(d); if (l < 1e-9f) continue; float rl = q.l, k = q.k; if (k < 0) { if (l <= rl) continue; k = -k; } float g = (l - rl) / l * k / ws; x[q.a] = x[q.a] + d * (g * wa); x[q.b] = x[q.b] - d * (g * wb); }
        for (U i = 0; i < n; i++) if (mode[i] == 2) { V d = x[i] - T[i]; float dn = dot(d, N[i]); V dt_ = d - N[i] * dn; float l = len(dt_); if (l > rt[i]) dt_ = dt_ * (rt[i] / l); dn = dn < 0 ? 0 : dn > hi[i] ? hi[i] : dn; x[i] = T[i] + dt_ + N[i] * dn; }
          else if (W[i] > 0) for (Cap& q : C) { V ab = q.b - q.a; float w = clamp01(dot(x[i] - q.a, ab) / std::max(1e-12f, dot(ab, ab))); V d = x[i] - (q.a + ab * w); float r = mix(q.r, q.s, w), l = dot(d, d); if (l < r * r) { l = std::sqrt(l); x[i] = x[i] + d * ((r - l) / std::max(l, 1e-6f)); } }
      }
      for (U i = 0; i < n; i++) vel[i] = (x[i] - y[i]) * (1 / dt); }
    fwrite(x.data(), 12, n, stdout); fflush(stdout); }
  return 0; }
