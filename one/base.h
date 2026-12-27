// noise, files, pictures with their smaller copies
#pragma once
#include "msh.h"
#include <fcntl.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>
#include <omp.h>
static const float PI = 3.14159265f, INF = 1e30f, RE = 6371e3f; static float TM = 0; // seconds of the film
static inline uint32_t hs(int x, int y, int z) { uint32_t h = x * 374761393u + y * 668265263u + z * 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; h = (h ^ (h >> 15)) * 2246822519u; return h ^ (h >> 16); }
static inline float h1(int x, int y, int z) { return (hs(x, y, z) & 0xffffff) * (1.f / 16777216); }
static inline float vn2(float x, float y, int s) { int i = (int)std::floor(x), j = (int)std::floor(y); x -= i; y -= j; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); return mix(mix(h1(i, j, s), h1(i + 1, j, s), x), mix(h1(i, j + 1, s), h1(i + 1, j + 1, s), x), y); }
static inline float vn3(V p) { int i = (int)std::floor(p.x), j = (int)std::floor(p.y), k = (int)std::floor(p.z); float x = p.x - i, y = p.y - j, z = p.z - k; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z); auto f = [&](int a) { return mix(mix(h1(i, j, a), h1(i + 1, j, a), x), mix(h1(i, j + 1, a), h1(i + 1, j + 1, a), x), y); }; return mix(f(k), f(k + 1), z); }
static inline float fb2(float x, float y, int n, int s = 0) { float a = .5f, r = 0; for (int o = 0; o < n; o++) { r += a * vn2(x, y, s + o); float t = x * 1.6f + y * 1.2f; y = y * 1.6f - x * 1.2f; x = t; a *= .5f; } return r; }
static inline float fb3(V p, int n) { float a = .5f, r = 0; for (int o = 0; o < n; o++) { r += a * vn3(p); p = V{p.y * 1.6f + p.z * 1.2f + 7, p.x * 2.02f + 3, p.z * 1.6f - p.y * 1.2f}; a *= .5f; } return r; }
static inline float fb3f(V p, float n) { float a = .5f, r = 0; int o = 0; for (; o < 12 && n > 0; o++, n -= 1) { r += a * (n >= 1 ? vn3(p) : mix(.5f, vn3(p), n)); p = V{p.y * 1.6f + p.z * 1.2f + 7, p.x * 2.02f + 3, p.z * 1.6f - p.y * 1.2f}; a *= .5f; } return r + a; } // octaves fade out instead of ending; the missing ones count as their mean
static const uint8_t* mapb(const std::string& f, size_t n) { int h = open(f.c_str(), O_RDONLY); struct stat s; if (h < 0 || fstat(h, &s) || (size_t)s.st_size < n) { fprintf(stderr, "no %s\n", f.c_str()); exit(1); } void* p = mmap(0, n, PROT_READ, MAP_PRIVATE, h, 0); close(h); return (const uint8_t*)p; }
static bool dims(const std::string& f, double* a, int& w, int& h) { FILE* q = fopen(f.c_str(), "r"); bool ok = q && fscanf(q, "%lf %lf %lf %d %d", a, a + 1, a + 2, &w, &h) == 5; if (q) fclose(q); if (!ok) { fprintf(stderr, "no %s\n", f.c_str()); exit(1); } return ok; }
static float LIN[256]; static void lins() { for (int i = 0; i < 256; i++) LIN[i] = std::pow(i / 255.f, 2.2f); }
struct Tex { int N = 4; bool wrap = false, lin = true; struct L { const uint8_t* p; int w, h; }; std::vector<L> l; std::vector<std::vector<uint8_t>> own; // N channels; the first three are colours when lin
  void make(const uint8_t* p, int w, int h, int n, bool li, bool wr) { N = n; lin = li; wrap = wr; l = {{p, w, h}}; while (w > 8 && h > 8) { int a = w / 2, b = h / 2; std::vector<uint8_t> o((size_t)a * b * n); const uint8_t* q = l.back().p;
#pragma omp parallel for
      for (int y = 0; y < b; y++) for (int x = 0; x < a; x++) for (int c = 0; c < n; c++) { size_t i = ((size_t)y * 2 * w + x * 2) * n + c, d = (size_t)w * n; float s; if (li && c < 3) { s = (LIN[q[i]] + LIN[q[i + n]] + LIN[q[i + d]] + LIN[q[i + d + n]]) * .25f; s = 255 * std::pow(s, 1 / 2.2f); } else s = (q[i] + q[i + n] + q[i + d] + q[i + d + n]) * .25f; o[((size_t)y * a + x) * n + c] = (uint8_t)(s + .5f); }
      own.push_back(std::move(o)); l.push_back({own.back().data(), a, b}); w = a; h = b; } }
  void tap(int k, float u, float v, float* o) const { const L& a = l[k]; float s = 1.f / (1 << k); u = u * s - .5f; v = v * s - .5f; int i = (int)std::floor(u), j = (int)std::floor(v); u -= i; v -= j; for (int c = 0; c < N; c++) o[c] = 0; for (int q = 0; q < 4; q++) { int x = i + (q & 1), y = std::max(0, std::min(a.h - 1, j + (q >> 1))); x = wrap ? ((x % a.w) + a.w) % a.w : std::max(0, std::min(a.w - 1, x)); float g = ((q & 1) ? u : 1 - u) * ((q >> 1) ? v : 1 - v); const uint8_t* p = a.p + ((size_t)y * a.w + x) * N; for (int c = 0; c < N; c++) o[c] += g * (lin && c < 3 ? LIN[p[c]] : p[c] * (1 / 255.f)); } }
  void at(float u, float v, float lod, float* o) const { lod = std::max(0.f, std::min(lod, l.size() - 1.001f)); int k = (int)lod; lod -= k; tap(k, u, v, o); if (lod < .02f || k + 1 >= (int)l.size()) return; float b[4]; tap(k + 1, u, v, b); for (int c = 0; c < N; c++) o[c] = mix(o[c], b[c], lod); } };
