// the land: heights and photographs in rasters of every fineness, and its mesh
#pragma once
#include "msh.h"
#include <sys/mman.h>
#include <sys/stat.h>
#include <fcntl.h>
#include <unistd.h>
#include <map>
#include <immintrin.h>
static std::string OUT = "/tmp/claude-0/s/584410812072/scratchpad/flight/out"; static const float LAKE = 418.66f; static float LIN[256];
static const uint8_t* mapFile(const std::string& f, size_t& n) { int h = open(f.c_str(), O_RDONLY); struct stat s; if (h < 0 || fstat(h, &s)) { n = 0; return nullptr; } n = s.st_size; void* p = mmap(0, n, PROT_READ, MAP_SHARED, h, 0); close(h); return p == MAP_FAILED ? nullptr : (const uint8_t*)p; }
static inline V lin(const uint8_t* p) { return {LIN[p[0]], LIN[p[1]], LIN[p[2]]}; }
static inline uint8_t back(float x) { return (uint8_t)(255 * std::pow(clamp01(x), 1 / 2.2f) + .5f); }
struct Photo { // a picture with all its smaller copies
  struct L { const uint8_t* p; int w, h; }; std::vector<L> l; std::vector<std::vector<uint8_t>> own;
  void make(const uint8_t* p, int w, int h, int levels = 99) { l = {{p, w, h}}; while (levels-- > 0 && w > 8 && h > 8) { int a = w / 2, b = h / 2; std::vector<uint8_t> o((size_t)a * b * 3); const uint8_t* q = l.back().p;
#pragma omp parallel for
      for (int y = 0; y < b; y++) for (int x = 0; x < a; x++) for (int c = 0; c < 3; c++) { size_t i = ((size_t)y * 2 * w + x * 2) * 3 + c; o[((size_t)y * a + x) * 3 + c] = back((LIN[q[i]] + LIN[q[i + 3]] + LIN[q[i + w * 3]] + LIN[q[i + w * 3 + 3]]) * .25f); }
      own.push_back(std::move(o)); l.push_back({own.back().data(), a, b}); w = a; h = b; } }
  V tap(int k, float u, float v) const { const L& a = l[k]; float s = 1.f / (1 << k); u = u * s - .5f; v = v * s - .5f; u = std::max(0.f, std::min(u, a.w - 1.001f)); v = std::max(0.f, std::min(v, a.h - 1.001f)); int x = (int)u, y = (int)v; u -= x; v -= y; const uint8_t* p = a.p + ((size_t)y * a.w + x) * 3; int e = a.w * 3; return mix(mix(lin(p), lin(p + 3), u), mix(lin(p + e), lin(p + e + 3), u), v); }
  V at(float u, float v, float lod) const { lod = std::max(0.f, std::min(lod, (float)l.size() - 1.001f)); int k = (int)lod; lod -= k; V a = tap(k, u, v); return lod < .02f || k + 1 >= (int)l.size() ? a : mix(a, tap(k + 1, u, v), lod); } // u, v in pixels of the finest
};
struct Raster { std::string name; float x0, z1, step; int w, h; const float* y = nullptr; Photo rgb; bool has(float x, float z, float m = 0) const { return y && x >= x0 + m && z <= z1 - m && x <= x0 + w * step - m && z >= z1 - h * step + m; }
  float at(float x, float z) const { float u = (x - x0) / step - .5f, v = (z1 - z) / step - .5f; u = std::max(0.f, std::min(u, w - 1.001f)); v = std::max(0.f, std::min(v, h - 1.001f)); int i = (int)u, j = (int)v; u -= i; v -= j; const float* p = y + (size_t)j * w + i; return mix(mix(p[0], p[1], u), mix(p[w], p[w + 1], u), v); } };
static std::vector<Raster> R; static const uint8_t* kind05 = nullptr; struct Fine { const uint8_t* p; std::vector<uint8_t> a, b; Photo ph; }; static std::vector<Fine> fine; static std::vector<int> fineAt; // 40 x 70 blocks
static inline float hgt(float x, float z) { for (auto& r : R) if (r.has(x, z, r.step * .5f)) return r.at(x, z); return 400; }
static inline float drop(float x, float z) { float d = (x - 1000) * (x - 1000) + (z - 2500) * (z - 2500); return std::max(0.f, d - 1.69e8f) / (2 * 6371e3f) * .87f; } // the globe falls away, beyond the far end of the lake
static inline int kindAt(float x, float z) { int i = (int)((x + 1000) * 2), j = (int)((6000 - z) * 2); return kind05 && i >= 0 && j >= 0 && i < 8000 && j < 14000 ? kind05[(size_t)j * 8000 + i] : -1; }
static inline V photo(float x, float z, float foot) {
  for (size_t k = 0; k < R.size(); k++) { const Raster& r = R[k]; if (!r.has(x, z, r.step) || r.rgb.l.empty()) continue; float lod = std::log2(std::max(foot, 1e-3f) / r.step); V c = r.rgb.at((x - r.x0) / r.step, (r.z1 - z) / r.step, lod);
    if (k == 0 && lod < 0 && !fine.empty()) { int i = (int)((x + 1000) / 100), j = (int)((z + 1000) / 100), q = i >= 0 && j >= 0 && i < 40 && j < 70 ? fineAt[j * 40 + i] : -1; if (q >= 0) { float u = (x + 1000 - i * 100) * 10, v = 1000 - (z + 1000 - j * 100) * 10; V f = fine[q].ph.at(u, v, std::log2(std::max(foot, .01f) / .1f)); c = mix(c, f, clamp01(-lod * 1.2f)); } }
    return c; }
  return {.1f, .13f, .07f}; }
static bool loadLand() {
  for (int i = 0; i < 256; i++) LIN[i] = std::pow(i / 255.f, 2.2f); size_t n; auto add = [&](std::string nm, float x0, float z1, float st, int w, int h, std::string hf, std::string cf) { Raster r; r.name = nm; r.x0 = x0; r.z1 = z1; r.step = st; r.w = w; r.h = h; r.y = (const float*)mapFile(OUT + "/" + hf, n); if (!r.y || n < (size_t)w * h * 4) { fprintf(stderr, "no heights %s\n", hf.c_str()); r.y = nullptr; } const uint8_t* c = mapFile(OUT + "/" + cf, n); R.push_back(std::move(r)); if (c && n >= (size_t)w * h * 3) R.back().rgb.make(c, w, h); else fprintf(stderr, "no photo %s\n", cf.c_str()); };
  R.reserve(8); add("near", -1000, 6000, .5f, 8000, 14000, "h05.f32", "alb05.rgb"); FILE* f = fopen((OUT + "/far.txt").c_str(), "r"); char nm[64]; float a, b, s; int w, h; while (f && fscanf(f, "%63s %f %f %f %d %d", nm, &a, &b, &s, &w, &h) == 6) add(nm, a, b, s, w, h, std::string(nm) + ".f32", std::string(nm) + ".rgb"); if (f) fclose(f);
  kind05 = mapFile(OUT + "/kind05.u8", n); if (n < 112000000) kind05 = nullptr; fineAt.assign(2800, -1); size_t m; const uint8_t *ix = mapFile(OUT + "/fine.idx", n), *px = mapFile(OUT + "/fine.rgb", m); if (ix && px && n >= 4) { uint32_t c = *(uint32_t*)ix; const int32_t* q = (const int32_t*)(ix + 4); c = std::min<size_t>(c, std::min((n - 4) / 8, m / 3000000)); fine.resize(c); for (uint32_t k = 0; k < c; k++) { fine[k].ph.make(px + (size_t)k * 3000000, 1000, 1000, 3); int i = (q[k * 2] + 1000) / 100, j = (q[k * 2 + 1] + 1000) / 100; if (i >= 0 && j >= 0 && i < 40 && j < 70) fineAt[j * 40 + i] = k; } }
  fprintf(stderr, "land: %zu rasters, %zu fine photos\n", R.size(), fine.size()); return R[0].y; }
// ---- value noise
static inline uint32_t hs(int x, int y, int z) { uint32_t h = x * 374761393u + y * 668265263u + z * 2147483647u * 3u + z * 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
static float VT[33 * 33 * 33 + 4]; static const bool vtReady = [] { for (int k = 0; k < 33; k++) for (int j = 0; j < 33; j++) for (int i = 0; i < 33; i++) VT[(k * 33 + j) * 33 + i] = (hs(i & 31, j & 31, k & 31) & 0xffff) / 32767.5f - 1; return true; }();
static inline float vn(float x, float y, float z) { float fx = std::floor(x), fy = std::floor(y), fz = std::floor(z); x -= fx; y -= fy; z -= fz; const float* p = VT + (((int)fz & 31) * 33 + ((int)fy & 31)) * 33 + ((int)fx & 31); x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z); __m128 a = _mm_loadu_ps(p), b = _mm_loadu_ps(p + 33), c = _mm_loadu_ps(p + 1089), d = _mm_loadu_ps(p + 1122); __m128 Y = _mm_set1_ps(y), Z = _mm_set1_ps(z); a = _mm_add_ps(a, _mm_mul_ps(_mm_sub_ps(b, a), Y)); c = _mm_add_ps(c, _mm_mul_ps(_mm_sub_ps(d, c), Y)); a = _mm_add_ps(a, _mm_mul_ps(_mm_sub_ps(c, a), Z)); float q[4]; _mm_storeu_ps(q, a); return q[0] + (q[1] - q[0]) * x; }
static inline float fbm(float x, float y, float z, int o) { float a = .5f, s = 0; while (o-- > 0) { s += a * vn(x, y, z); x = x * 2.03f + 17.1f; y = y * 2.03f + 3.7f; z = z * 2.03f + 9.2f; a *= .5f; } return s; }
// where it is nearly upright, half a metre is too coarse for the measured heights: neighbouring columns would stand out like teeth
static float wallHgt(float x, float z) { float y = hgt(x, z), gx = hgt(x + 1.5f, z) - hgt(x - 1.5f, z), gz = hgt(x, z + 1.5f) - hgt(x, z - 1.5f), a = sm(1.3f, 2.3f, std::sqrt(gx * gx + gz * gz) / 3); if (a <= 0) return y; float s = 0, w = 0; for (int i = -4; i <= 4; i++) for (int j = -4; j <= 4; j++) { float g = std::exp(-(i * i + j * j) / 6.f); s += g * hgt(x + i * .6f, z + j * .6f); w += g; } return mix(y, s / w, a); }
static inline float rough(V p) { float b = .5f - std::fabs(fbm(p.x * .055f, p.y * .022f, p.z * .055f, 2)) * 2.2f, c = fbm(p.x * .15f, p.y * .03f, p.z * .15f, 2); return 1.9f * b + .8f * c; } // nothing finer up and down than the grid can carry on an upright wall; layers and cracks are in the shading
// ---- the mesh, finer the closer it comes to the way; borders of finer tiles follow the coarser neighbour
struct Tile { int lv; float x, z; }; static std::vector<V> LV; struct Grid { uint32_t start, stride; uint16_t w, h; }; static std::vector<Grid> LG;
static void meshLand(const std::vector<V>& way) {
  const int T = 200, NX = 40 + 0, NZ = 45; const float X0 = -3000, Z0 = -2000; auto lvl = [&](int i, int j) { if (i < 0 || j < 0 || i >= NX || j >= NZ) return 8; float x = X0 + i * T, z = Z0 + j * T, b = 1e9; for (const V& p : way) { float dx = std::max(std::max(x - p.x, p.x - x - T), 0.f), dz = std::max(std::max(z - p.z, p.z - z - T), 0.f); b = std::min(b, dx * dx + dz * dz); } b = std::sqrt(b); bool in = x >= -1000 && x + T <= 3000 && z >= -1000 && z + T <= 6000; return b < 260 && in ? 1 : b < 700 && in ? 2 : b < 1700 ? 4 : 8; }; // steps in half metres
  std::vector<int> L((NX + 2) * (NZ + 2)); for (int j = -1; j <= NZ; j++) for (int i = -1; i <= NX; i++) L[(j + 1) * (NX + 2) + i + 1] = lvl(i, j); auto lv = [&](int i, int j) { return L[(j + 1) * (NX + 2) + i + 1]; };
  size_t tot = 0; for (int j = 0; j < NZ; j++) for (int i = 0; i < NX; i++) { int s = lv(i, j), n = T * 2 / s + 1; LG.push_back({(uint32_t)tot, (uint32_t)n, (uint16_t)n, (uint16_t)n}); tot += (size_t)n * n; }
  size_t base = tot; for (size_t k = 1; k < R.size(); k++) if (R[k].step > 3) { int w = R[k].w, h = R[k].h; LG.push_back({(uint32_t)tot, (uint32_t)w, (uint16_t)w, (uint16_t)h}); tot += (size_t)w * h; } LV.resize(tot + 1);
#pragma omp parallel for schedule(dynamic, 4)
  for (int q = 0; q < NX * NZ; q++) { int i = q % NX, j = q / NX, s = lv(i, j), n = T * 2 / s + 1; V* v = &LV[LG[q].start]; float x = X0 + i * T, z = Z0 + j * T, st = s * .5f; for (int b = 0; b < n; b++) for (int a = 0; a < n; a++) { float px = x + a * st, pz = z + b * st; v[b * n + a] = {px, s <= 2 ? wallHgt(px, pz) : hgt(px, pz), pz}; }
    auto edge = [&](int o, int at, int step) { if (o <= s) return; int r = o / s; for (int k = 0; k + r < n; k += r) for (int m = 1; m < r; m++) v[at + (k + m) * step].y = mix(v[at + k * step].y, v[at + (k + r) * step].y, m / (float)r); }; edge(lv(i, j - 1), 0, 1); edge(lv(i, j + 1), (n - 1) * n, 1); edge(lv(i - 1, j), 0, n); edge(lv(i + 1, j), n - 1, n); }
  // rock is not smooth: ledges, ribs and overhangs, pushed out of the wall itself
#pragma omp parallel for schedule(dynamic, 4)
  for (int q = 0; q < NX * NZ; q++) { int i = q % NX, j = q / NX, s = lv(i, j), n = T * 2 / s + 1; if (s > 4) continue; V* v = &LV[LG[q].start]; for (int k = 0; k < n * n; k++) { V p = v[k]; float gx = hgt(p.x + 2, p.z) - hgt(p.x - 2, p.z), gz = hgt(p.x, p.z + 2) - hgt(p.x, p.z - 2), sl = std::sqrt(gx * gx + gz * gz) * .25f, a = sm(1.1f, 2.0f, sl); if (a <= 0) continue; float edge = std::min(std::min(p.x - (X0 + i * T), X0 + i * T + T - p.x), std::min(p.z - (Z0 + j * T), Z0 + j * T + T - p.z)); (void)edge; V m = norm({-gx, 4, -gz}); v[k] = p + m * (a * rough(p)); } }
  size_t o = base; float ix0 = X0, ix1 = X0 + NX * T, iz0 = Z0, iz1 = Z0 + NZ * T; for (size_t k = 1; k < R.size(); k++) if (R[k].step > 3) { const Raster& r = R[k];
#pragma omp parallel for
      for (int b = 0; b < r.h; b++) for (int a = 0; a < r.w; a++) { float x = r.x0 + (a + .5f) * r.step, z = r.z1 - (b + .5f) * r.step, y = r.y[(size_t)b * r.w + a] - drop(x, z), m = std::min(std::min(x - ix0, ix1 - x), std::min(z - iz0, iz1 - z)); if (m > 0) y -= std::min(m, 200.f) * 1.5f; LV[o + (size_t)b * r.w + a] = {x, y, z}; }
      o += (size_t)r.w * r.h; ix0 = r.x0 + r.step; ix1 = r.x0 + (r.w - 1) * r.step; iz0 = r.z1 - (r.h - 1) * r.step; iz1 = r.z1 - r.step; }
  fprintf(stderr, "mesh: %.1f million corners\n", tot / 1e6); }
