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
- several pictures from one start (much quicker): `node film/shoot.cjs DIR/test.html out.png 3:1500,7:900:4 0 1 30 0 960` -> out-3-1500.png ...; `7:900:4` = four frames in a row, for the time.
  It prints milliseconds and processor seconds per frame; one recorder keeps one core busy, so the processor seconds are the honest number while others work beside it. `SYNC=1` lists every face
- `FMT=cube` then `python3 film/seams.py`: how well the faces agree along the twelve edges
- `YAW=90 FMT=180` then `python3 film/stereo.py`: disparities against ordinary stereo with the head turned that way
- `ODSTEST=1` before build.py: every surface shows how wrong its stereo is (black = right)
- `python3 film/queue.py PAGE OUT 4` films everything and goes on after an interruption when started again (its first lines say how); it asks the page how many stops there are and how long they are.
  One recorder uses one core, so four of them. Pieces started anywhere give bit for bit the same pictures, as every piece has a browser of its own. A list of stops (3:1500,7:900) shares one browser:
  from the second stop on, clocks may stand a little differently. Good for looking, not for joining
- `PROF=1` before shoot.cjs: what every object of the scene costs

## What a scene has to keep to, so that it works all round

The recorder draws six pictures per eye, and the shaders move every CORNER of a mesh by its own eye distance and bend the picture a little. Hence:

1. Every vertex goes through `toView()` and `projV()`, every ray starts at `eyeP()` (exact in the fragment shader; in a vertex shader it is the middle of the head) and runs along `rayN()` or away from the
   point drawn. Never work with uU.w, uF.w or gl_FragCoord yourself.
2. Triangles must look small from where he is: corners at most about 6 degrees apart (.15 m on ground 1.5 m below him, .4 m at 4 m, 10 m at 100 m), smoke and cloud hulls too. Larger ones bend the stereo
   near him and miss their other half by a pixel or two at the edges of the faces. `split(P, I, far)` in film/build.py halves the edges of a finished mesh (used for the snow of the mountain).
   Things worked out for each pixel along `rayN()` (sky, water from below) have no such limit; take the ray from the pixel, never from the corners.
3. Billboards face the PLACE of the head (made from the direction to the thing), not the camera's right and up: those jump at the edges of the faces.
4. Points (gl_PointSize, gl_PointCoord) are corrected by the recorder. Keep them under about 20 pixels, larger ones are cut at the edges of the faces.
5. Nothing on the screen as a whole: no vignette, no blur by neighbouring pixels, no size or level of detail by the pixels' derivatives that must match across an edge; `pix()` is the same everywhere.
6. Nothing left out because it is behind him. `inView()` always says yes in the film; what depends on `cam[3..5]` (where he looks) must not make things vanish. `Swarm` leaves out what a face does not show by itself;
   other heavy things can do the same: `globalThis.filmParts?.add({ face(cam) {} })`, called before every face, with null = show everything (`inFace` in film/build.py).
7. A scene that draws a picture of its own (a mirror, a map of the far hills) with changed lens values: the block U has 8 vectors in the film (32 numbers, not 24). Copy the whole block. For a flat picture put
   U[7] = (0, 2 / width, 2 / height, angle of one pixel) and U[6].w = 0 (no eye distance); leave the axis in U[6].xyz. Otherwise it is bent like the face being drawn, and `rayF()` belongs to another size.
