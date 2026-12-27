// film/atlas.glsl the other way round: which direction a pixel of one eye's 1920 x 2160 half shows, and where that eye stands
#pragma once
#include "msh.h"
static inline float unb(float e) { float a = std::fabs(e); return (e < 0 ? -1 : 1) * (2 - std::sqrt(std::max(0.f, 4 - 3 * a))); }
static inline V atlasDir(float x, float y) { // x, y in pixels of the full size
  if (y < 1088) {
    if (x < 1088) return norm({unb((x - 544) / 540), unb((544 - y) / 540), 1});
    float s = y < 544 ? 1 : -1, w = s > 0 ? (540 - y) / 268 : (y - 548) / 268, e = -4 + std::sqrt(std::max(0.f, 16 - 8 * (w - 1.125f))); return norm({unb((x - 1504) / 412), s, unb(e)}); }
  float ty = unb((1624 - y) / 532); if (x >= 704 && x < 1216) return norm({-unb((x - 960) / 256), ty, -1});
  bool r = x < 704; float u = ((r ? x : 1920 - x) - 354) / 350, p = (1 - std::sqrt(std::max(0.f, 1 - .536f * (u - .134f)))) / .268f; return norm({r ? 1.f : -1.f, ty, -unb(p)}); }
static inline V eyeOff(V d, float half) { float q = std::sqrt(d.x * d.x + d.z * d.z); if (q < 1e-6f) return {0, 0, 0}; float e = std::fabs(std::asin(std::max(-1.f, std::min(1.f, d.y)))) * 57.29578f, k = half * (1 - sm(58, 84, e)) / q; return {d.z * k, 0, -d.x * k}; }
static inline void atlasUV(V d, float& X, float& Y) { V a{std::fabs(d.x), std::fabs(d.y), std::fabs(d.z)}; auto b = [](float p) { return p * (4 - std::fabs(p)) / 3; };
  if (a.y >= std::max(a.x, a.z)) { float p = b(d.x / a.y), q = b(d.z / a.y), w = .125f * (1 - q * q) - q + 1; X = 1504 + 412 * p; Y = d.y > 0 ? 540 - 268 * w : 548 + 268 * w; } else if (d.z >= a.x) { X = 544 + 540 * b(d.x / d.z); Y = 544 - 540 * b(d.y / d.z); } else if (a.z >= a.x) { X = 960 + 256 * b(-d.x / a.z); Y = 1624 - 532 * b(d.y / a.z); } else { float p = b(-d.z / a.x), x = 354 + 350 * (p + .134f * (1 - p * p)); X = d.x > 0 ? x : 1920 - x; Y = 1624 - 532 * b(d.y / a.x); } }
