# The Flight: a wingsuit film over the real Hinterrugg, drawn by a ray tracer of its own

**World**: metres; x = east (E - 2740000), y = height above the sea, z = north (N - 1220000). Left-handed, like the viewer space of `film/FORMAT.md` (+x right, +y up, +z front). All colours in files are sRGB bytes.
The heading of the film never turns: front = `F = (-.10, 0, -.995)` (south, a touch west), right = `R = (-.995, 0, .10)`. **Heading space** = (right, up, front) with its origin between the pilot's eyes.
**Sun**: early summer morning, direction to the sun `(.80, .47, -.37)` (from the left of the flight, a little ahead). Lake level y = 418.66.

**Film**: 150 s, 30 pictures a second.
| s | |
|---|---|
| 0 - 11 | stands on the edge of the summit (2306 m), two friends in wingsuits beside him, choughs in the wind, ibex on the ridge |
| 11 - 13 | leans forward and pushes off; the friends follow |
| 13 - 88 | flies head first, 40 to 55 m/s, close over ridge, rock bands, gorge and tree tops; the friends ahead to the left and right, an eagle for a while |
| 88 - 92 | the parachute opens, he swings under it |
| 92 - 146 | glides over the turquoise lake (10 m/s forward, 5 down), sailing boats, the friends under their canopies |
| 146 - 150 | flares and stands in the shallow water at the shore |

## Files (little endian), made by scripts in this folder, written to `$FLY` (default /tmp/claude-0/s/584410812072/scratchpad/flight/out)
- **`*.msh`**: `"MSH1"`, u32 nv, u32 nt, f32 pos[nv][3], f32 nrm[nv][3], u8 rgbm[nv][4] (sRGB colour, material), u32 idx[nt][3]. Triangles are seen from both sides.
- **`*.anm`**: `"ANM1"`, u32 nv, u32 nt, u32 nk, f32 loop (seconds after which it repeats, 0 = never), f32 time[nk], u8 rgbm[nv][4], u32 idx[nt][3], then nk times f32 pos[nv][3]. Read with straight lines between keys, normals are worked out from the triangles
  (smooth across shared corners: double the corners where an edge shall be sharp).
- Materials: 0 matt, 1 leaf or needle (light shines through), 2 bark, 3 cloth (light shines through a little), 4 lacquer or plastic with a highlight, 5 visor/dark glass (mirrors the sky), 6 feather or fur, 7 metal, 8 lines and cords.
- `./view FILE out.ppm [yaw pitch dist seconds w h]` draws such a file (turn, height angle, distance in units of its size), lit by the film's sun. `mshio.py` reads and writes both kinds.
- `men_open.py OUT`: how the friends' parachutes open (`mateN_open.anm`, 4 s from 90.2 s on); run after `men_make.py mates hang` and before `path.py`.
