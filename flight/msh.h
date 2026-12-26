// the two kinds of model files, see FLIGHT.md
#pragma once
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <cstring>
#include <cmath>
#include <string>
#include <vector>
#include <algorithm>
struct V { float x, y, z; };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline V operator*(V a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V a) { return std::sqrt(dot(a, a)); }
static inline V norm(V a) { float l = len(a); return l > 1e-20f ? a * (1 / l) : V{0, 1, 0}; }
static inline float mix(float a, float b, float t) { return a + (b - a) * t; }
static inline V mix(V a, V b, float t) { return a + (b - a) * t; }
static inline float clamp01(float x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
static inline float sm(float a, float b, float x) { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); }
struct Msh {
  uint32_t nv = 0, nt = 0, nk = 1; float loop = 0; std::vector<float> time; std::vector<V> pos, nrm, key; std::vector<uint8_t> rgbm; std::vector<uint32_t> idx;
  bool load(const std::string& f) {
    FILE* h = fopen(f.c_str(), "rb"); if (!h) { fprintf(stderr, "no %s\n", f.c_str()); return false; } char m[5] = {0}; bool ok = fread(m, 1, 4, h) == 4; auto rd = [&](void* p, size_t n) { if (n && fread(p, 1, n, h) != n) ok = false; };
    rd(&nv, 4); rd(&nt, 4); bool a = !strcmp(m, "ANM1"); if (!a && strcmp(m, "MSH1")) ok = false; if (!ok) { fclose(h); return false; } pos.resize(nv); nrm.resize(nv); rgbm.resize(nv * 4); idx.resize(nt * 3);
    if (a) { rd(&nk, 4); rd(&loop, 4); time.resize(nk); rd(time.data(), nk * 4); rd(rgbm.data(), nv * 4); rd(idx.data(), nt * 12); key.resize((size_t)nk * nv); rd(key.data(), key.size() * 12); at(0); }
    else { rd(pos.data(), nv * 12); rd(nrm.data(), nv * 12); rd(rgbm.data(), nv * 4); rd(idx.data(), nt * 12); }
    for (uint32_t i : idx) if (i >= nv) ok = false; fclose(h); if (!ok) fprintf(stderr, "bad %s\n", f.c_str()); return ok;
  }
  void at(float t) { // the shape t seconds after its beginning
    if (key.empty()) return; if (loop > 0) t -= loop * std::floor(t / loop); uint32_t k = 0; while (k + 2 < nk && t >= time[k + 1]) k++; uint32_t l = nk > 1 ? k + 1 : k; float u = nk > 1 ? clamp01((t - time[k]) / std::max(1e-6f, time[l] - time[k])) : 0;
    for (uint32_t i = 0; i < nv; i++) pos[i] = mix(key[(size_t)k * nv + i], key[(size_t)l * nv + i], u);
    normals();
  }
  void normals() {
    std::fill(nrm.begin(), nrm.end(), V{0, 0, 0}); for (uint32_t i = 0; i < nt; i++) { uint32_t a = idx[i * 3], b = idx[i * 3 + 1], c = idx[i * 3 + 2]; V n = cross(pos[b] - pos[a], pos[c] - pos[a]); nrm[a] = nrm[a] + n; nrm[b] = nrm[b] + n; nrm[c] = nrm[c] + n; } for (V& n : nrm) n = norm(n);
  }
};
