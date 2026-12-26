// The air: Rayleigh, haze and ozone round a real globe, light scattered once exactly and more often in the mean (after Hillaire 2020). Tables are made anew for the height of the eye in every picture.
#pragma once
#include "msh.h"
namespace sky {
static const float RE = 6371e3f, TOP = 6451e3f; static const V BR{5.802e-6f, 13.558e-6f, 33.1e-6f}, BO{.650e-6f, 1.881e-6f, .085e-6f}; static const float BM = 4.4e-6f, BMA = .5e-6f, HR = 8000, HM = 1500, G = .78f;
static V SUN; static const V E0{21.f, 20.f, 19.f}; // light of the sun outside the air
static inline V vexp(V a) { return {std::exp(a.x), std::exp(a.y), std::exp(a.z)}; }
struct Den { V sR, ext; float sM; };
static inline Den den(float h) { float r = std::exp(-h / HR), m = std::exp(-h / HM), o = std::max(0.f, 1 - std::fabs(h - 25000) / 15000); Den d; d.sR = BR * r; d.sM = BM * m; d.ext = d.sR + BO * o + V{1, 1, 1} * (d.sM + BMA * m); return d; }
static const int TW = 256, TH = 64, MW = 32; static V T[TH][TW], M[MW][MW];
static inline float toTop(float r, float mu) { return -r * mu + std::sqrt(std::max(0.f, r * r * (mu * mu - 1) + TOP * TOP)); }
static inline V look(const V* t, int w, int h, float u, float v) { float x = clamp01(u) * (w - 1), y = clamp01(v) * (h - 1); int i = std::min(w - 2, (int)x), j = std::min(h - 2, (int)y); x -= i; y -= j; const V* a = t + j * w + i; return mix(mix(a[0], a[1], x), mix(a[w], a[w + 1], x), y); }
static inline V trans(float h, float mu) { return look(&T[0][0], TW, TH, .5f + .5f * (mu >= 0 ? 1.f : -1.f) * std::sqrt(std::fabs(mu)), std::sqrt(clamp01(h / 80e3f))); } // from height h towards the sky
static inline V many(float h, float mu) { return look(&M[0][0], MW, MW, .5f + .5f * mu, std::sqrt(clamp01(h / 80e3f))); }
static void init(V sun) {
  SUN = norm(sun);
  for (int j = 0; j < TH; j++) for (int i = 0; i < TW; i++) { float v = j / float(TH - 1), h = v * v * 80e3f, a = 2.f * i / (TW - 1) - 1, mu = a * std::fabs(a), r = RE + h; V d{0, 0, 0}; float t1 = toTop(r, mu); bool gr = mu < 0 && r * r * (mu * mu - 1) + RE * RE > 0; if (gr) { T[j][i] = {0, 0, 0}; continue; }
      const int n = 64; for (int k = 0; k < n; k++) { float t = t1 * (k + .5f) / n, q = std::sqrt(r * r + t * t + 2 * r * mu * t) - RE; d = d + den(std::max(q, 0.f)).ext * (t1 / n); } T[j][i] = vexp(d * -1); }
  for (int j = 0; j < MW; j++) for (int i = 0; i < MW; i++) { float v = j / float(MW - 1), h = v * v * 80e3f, mus = 2.f * i / (MW - 1) - 1, r = RE + h; V L{0, 0, 0}, f{0, 0, 0}; const int n = 8; V s{std::sqrt(std::max(0.f, 1 - mus * mus)), mus, 0};
      for (int a = 0; a < n; a++) for (int b = 0; b < n; b++) { float mu = 1 - 2 * (a + .5f) / n, ph = 6.2831853f * (b + .5f) / n, q = std::sqrt(1 - mu * mu); V d{q * std::cos(ph), mu, q * std::sin(ph)}; float dd = r * r * (mu * mu - 1) + RE * RE; bool gr = mu < 0 && dd > 0; float t1 = gr ? -r * mu - std::sqrt(dd) : toTop(r, mu); V tr{1, 1, 1};
          const int m = 20; float ds = t1 / m; for (int k = 0; k < m; k++) { float t = (k + .5f) * ds; V P = V{0, r, 0} + d * t; float R = len(P), hh = std::max(0.f, R - RE), ms = dot(P, s) / R; Den D = den(hh); V st = vexp(D.ext * -ds), sc = D.sR + V{1, 1, 1} * D.sM; V in = V{(1 - st.x) / D.ext.x, (1 - st.y) / D.ext.y, (1 - st.z) / D.ext.z}; bool up = ms > -std::sqrt(std::max(0.f, 1 - RE * RE / (R * R))); V lit = up ? trans(hh, ms) : V{0, 0, 0}; L = L + tr * in * sc * lit * .0795775f; f = f + tr * in * sc; tr = tr * st; }
          if (gr) { V P = V{0, r, 0} + d * t1; float ms = dot(P, s) / len(P); if (ms > 0) L = L + tr * trans(0, ms) * (ms * .2f / 3.14159f); } }
      L = L * (1.f / (n * n)); f = f * (1.f / (n * n)); M[j][i] = {L.x / (1 - f.x), L.y / (1 - f.y), L.z / (1 - f.z)}; }
}
static inline float phR(float c) { return .0596831f * (1 + c * c); }
static inline float phM(float c) { float g2 = G * G; return .1193662f * (1 - g2) * (1 + c * c) / ((2 + g2) * std::pow(1 + g2 - 2 * G * c, 1.5f)); }
// what the air adds and leaves along a ray, as a table of direction and distance
static const int AZ = 96, EL = 128, DI = 40; static std::vector<V> In, Tr, Sky; static V up, horizon, bounce, sunHere; static float D0 = 60, D1 = 250e3;
static inline float elev(float v) { float a = 2 * v - 1; return a * std::fabs(a) * 1.5707963f; } static inline float velev(float e) { float a = e / 1.5707963f; return .5f + .5f * (a < 0 ? -1 : 1) * std::sqrt(std::fabs(a)); }
static inline float slice(float d) { return std::log(std::max(d, D0) / D0) / std::log(D1 / D0) * (DI - 2) + 1; }
static void frame(float eyeH) { // the direction's table runs round from the sun (0) to its opposite (1)
  In.assign(AZ * EL * DI, V{0, 0, 0}); Tr.assign(AZ * EL * DI, V{1, 1, 1}); Sky.assign(AZ * EL, V{0, 0, 0}); float sy = SUN.y, sx = std::sqrt(1 - sy * sy), r = RE + eyeH;
#pragma omp parallel for schedule(dynamic, 2)
  for (int j = 0; j < EL; j++) for (int i = 0; i < AZ; i++) { float e = elev(j / float(EL - 1)), a = 3.14159265f * i / (AZ - 1); V d{std::cos(e) * std::cos(a), std::sin(e), std::cos(e) * std::sin(a)}, s{sx, sy, 0}; float c = dot(d, s), pr = phR(c), pm = phM(c); float mu = d.y, dd = r * r * (mu * mu - 1) + RE * RE; bool gr = mu < 0 && dd > 0; float end = gr ? -r * mu - std::sqrt(dd) : toTop(r, mu); V L{0, 0, 0}, tr{1, 1, 1}; float t0 = 0;
      auto go = [&](float t1, int n) { float ds = (t1 - t0) / n; for (int k = 0; k < n; k++) { V P = V{0, r, 0} + d * (t0 + (k + .5f) * ds); float R = len(P), hh = std::max(0.f, R - RE), ms = dot(P, s) / R; Den D = den(hh); V st = vexp(D.ext * -ds), sc = D.sR + V{1, 1, 1} * D.sM; V src = trans(hh, ms) * (D.sR * pr + V{1, 1, 1} * (D.sM * pm)) + many(hh, ms) * sc; L = L + tr * src * V{(1 - st.x) / D.ext.x, (1 - st.y) / D.ext.y, (1 - st.z) / D.ext.z}; tr = tr * st; } t0 = t1; };
      for (int k = 1; k < DI; k++) { float t1 = D0 * std::pow(D1 / D0, (k - 1) / float(DI - 2)); if (t1 < end) go(t1, 3); size_t q = (size_t)(j * AZ + i) * DI + k; In[q] = L * E0; Tr[q] = tr; }
      if (t0 < end) go(end, 24); if (gr) { V P = V{0, r, 0} + d * end; float ms = dot(P, s) / len(P); L = L + tr * trans(0, ms) * V{.04f, .06f, .05f} * (ms / 3.14159f); } Sky[j * AZ + i] = L * E0; }
  up = {0, 0, 0}; horizon = {0, 0, 0}; float wh = 0; for (int j = EL / 2; j < EL; j++) for (int i = 0; i < AZ; i++) { float e = elev(j / float(EL - 1)), de = std::fabs(elev(std::min(1.f, (j + .5f) / (EL - 1))) - elev((j - .5f) / (EL - 1))), w = std::cos(e) * de * 6.2831853f / (AZ - 1) * (i == 0 || i == AZ - 1 ? .5f : 1.f); V l = Sky[j * AZ + i]; l = {std::min(l.x, 3.f), std::min(l.y, 3.f), std::min(l.z, 3.f)}; up = up + l * (w * std::sin(e)); horizon = horizon + l * (w * std::cos(e)); wh += w * std::cos(e); }
  horizon = horizon * (3.14159f / wh); sunHere = trans(eyeH, sy) * E0; bounce = (sunHere * sy + up) * V{.085f, .11f, .065f}; // irradiances: of the open sky, of its edge, of the land from below
}
struct At { int i, j; float x, y; };
static inline At at(V d) { float e = std::asin(std::max(-1.f, std::min(1.f, d.y))), q = std::sqrt(std::max(1e-12f, d.x * d.x + d.z * d.z)), sq = std::sqrt(SUN.x * SUN.x + SUN.z * SUN.z), a = std::acos(std::max(-1.f, std::min(1.f, (d.x * SUN.x + d.z * SUN.z) / (q * sq)))); At r; r.x = a / 3.14159265f * (AZ - 1); r.y = velev(e) * (EL - 1); r.i = std::min(AZ - 2, (int)r.x); r.j = std::min(EL - 2, (int)r.y); r.x -= r.i; r.y -= r.j; return r; }
static inline V heaven(V d) { At a = at(d); const V* p = &Sky[a.j * AZ + a.i]; return mix(mix(p[0], p[1], a.x), mix(p[AZ], p[AZ + 1], a.x), a.y); }
// C seen through the air over the distance t; below the eye's horizon the table is smooth enough to be read as it is
static inline V through(V C, V d, float t) { At a = at(d); float s = t < D0 ? t / D0 : std::min(slice(t), DI - 1.001f); int k = (int)s; s -= k; V I{0, 0, 0}, Q{0, 0, 0}; for (int n = 0; n < 4; n++) { float w = (n & 1 ? a.x : 1 - a.x) * (n & 2 ? a.y : 1 - a.y); size_t q = (size_t)((a.j + (n >> 1)) * AZ + a.i + (n & 1)) * DI + k; I = I + mix(In[q], In[q + 1], s) * w; Q = Q + mix(Tr[q], Tr[q + 1], s) * w; } return C * Q + I; }
}
