# The film's picture format "360"

One frame is 3840 x 2160 at 30 a second and holds the whole sphere for both eyes. Left half = left eye, right half = right eye, each 1920 x 2160.
Each half is an atlas of cube faces. `vec2 atlas(vec3 d)` in `film/atlas.glsl` says where a direction is stored; it is the one definition, `film/look.py` and `film/rig.js` follow it.

Directions: viewer space, +x right, +y up, +z front (the heading of the film, yaw 0). Result: 0..1 inside one eye's half, y from the TOP.
Whole frame: `uv = vec2(r.x * .5 + (right eye ? .5 : 0.), r.y)`; with a texture whose y starts at the bottom use `1. - r.y`.

## Tiles (pixels from the top left of one half)

| tile | x | y | size | pixels per degree |
|---|---|---|---|---|
| front | 0 | 0 | 1088 x 1088 | 12 x 12 |
| up (front edge at the bottom) | 1088 | 0 | 832 x 544 | 9 across, 7.4 (front) to 4.5 (back) |
| down (front edge at the top) | 1088 | 544 | 832 x 544 | the same |
| strip right, back, left: one unbroken picture of 270 degrees | 0 | 1088 | 1920 x 1072 | across 10 (next to the front) to 5.6 (back), 11.8 high |

- Tile edges lie on multiples of 32. Around the front, up and down tiles and around the strip lie 4 pixels of padding in which the picture simply goes on, so linear
  filtering and compression never mix neighbours that do not belong together. Inside the strip (x = 704 and 1216) the picture is continuous, no padding is needed.
- On a face a tangent t (-1..1) sits at e = t (4 - |t|) / 3, which is equal angles to within 7 percent and needs no arc tangent. The side faces are bent once more
  (w = e + .134 (1 - e^2)) so that they are finer next to the front; up and down likewise with .125.
- Player: linear filter, no mipmaps, clamp to edge, `highp`. The function has jumps between tiles, so never let the hardware choose a mip level from it. Cheaper still: a cube (each face
  a net of about 24 x 24 squares, corner positions = directions, atlas() worked out at the corners with the face held fixed); for that evaluate the branch of the face, not the direction's.
- Cropped or smaller versions keep the ratio: everything scales with the width of the half (`shoot.cjs ... 960` gives 1920 x 1080).

## Stereo

Omnidirectional: for every direction the eye stands 31.5 mm to the side of the head's middle, at right angles to that direction, so depth is right wherever he turns.
Between 58 and 84 degrees up and down the distance fades to nothing: straight up and down both eyes see the same. The head's roll is not in the film: turn the sampled direction by the
head's full rotation, but keep in mind that depth is only exact with a level head.

## Tools

- `python3 film/build.py DIR` then `node film/shoot.cjs DIR/test.html out.png STOP FRAME 1 30 0 960` (a quick look; without `0 960` the full size)
- `python3 film/look.py out.png 0,90,180,270 0 100 view.png` = what the glasses show, both eyes side by side
- `FMT=180` before shoot.cjs: the half sphere format of the first films
