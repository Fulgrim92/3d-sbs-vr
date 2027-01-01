# Skywalk 3D

A stereo 3D film for a phone in a lens headset: space, oceans and mountains, drawn entirely by code and filmed ahead of time, so the phone only has to play video. Eighteen scenes, more than twenty minutes, all of them all the way round: turn as far as you like, look straight up or down.

| | |
|---|---|
| Ocean | *The Wave* (a ride through the barrel, then the dive), *Coral Garden*, *Giants of the Blue*, *The Midnight Zone*, *Black Smokers*, *The Salmon Run* |
| Mountain | *Roof of the World*, *The Descent* (on skis from the summit to the frozen lake), *The Flight* (in a wingsuit from the Hinterrugg down to Lake Walen; the land is real, drawn from the Swiss land survey: © swisstopo) |
| Space | *One Earth* (one unbroken flight: from orbit to Iceland, through the northern lights, round the night side to Hawaii and into the sea; the land is real), *Above the Sky*, *Ocean World*, *The Moon*, *The Star*, *Ringed Giant*, *Inside the Rings*, *Emission Nebula*, *Spiral Galaxy*, *The Real Sky* |

## Install

1. On the phone, open [Skywalk3D-three.apk](../../raw/main/Skywalk3D-three.apk) and install it (Android 8 or newer; allow installing from the browser).
2. Open the app with Wi-Fi switched on and put the phone into the headset. Look ahead and hold still: all scenes hang on a round wall about you. Look at one until the ring is full, and it begins. The films are loaded while you watch and take up about 0.3 GB; what has been seen makes room for what comes next. The app measures the connection and begins when the film can run through; the first wait is used to fit the picture to your eyes.
3. Without Wi-Fi: **Keep the films on the phone** saves all of them beforehand, **Free up space** removes them again.

The app reads the films from this repository without signing in, so the repository has to be public.

**Settings:** touch the screen twice while the wall is shown, or go back. There the scenes can also be started by touching them.

**Menu in a film:** look down and hold still until the small bar is full, then rest your eyes on a sign. The first one leads back to the wall of all scenes. **Fit to my eyes** adjusts the picture with head movements only.

## What is where

| | |
|---|---|
| `src/` | the scenes: three.js for the plumbing, own GLSL for everything seen; `ocean/`, `peak/`, `ski/`, `surf/`, `salmon/` |
| `film/` | the film camera, packing, checks, `publish.py` and `push.sh` (cut the films into checked pieces and put them on a branch) |
| `films/list-2.json` | the list the app reads: scenes, their order, and the pieces of each film with checksums (`films/index.json`: the same for the app up to v15) |
| `flight/` | *The Flight*: its own ray tracer in C++ (`fly.cpp`, needs Embree 4), the way through the air (`path.py`), and the tools that make land, trees, animals and people; formats in `FLIGHT.md` |
| `one/` | *One Earth*: its own ray tracer in C++ (`one.cpp`), the way of the camera (`keys.py`, `way.py`), the scripts that fetch and prepare the land (`land1.py` to `land10.py`), animals (`animals.mjs`, `sea.py`) and sound (`sound.py`) |
| `android/` | the player; `Hall.java` and `Wall.java`: the round wall of scenes; its pictures come from `film/previews.py`; `Flow.java` loads the films while they are watched |
| branches `films-*` | the films themselves; they hold no code |

Build: `npm ci && node build.mjs` (page), `python3 film/build.py DIR` (film camera), `cd android && VC=n KS=your.keystore ./build.sh` (app; needs the Android SDK and your own signing key).

## Credits

three.js (MIT). Star, constellation and Messier data: d3-celestial, © 2015 Olaf Frohn (BSD 3-Clause). Photographs in *The Real Sky*: DSS2 / CDS. Land in *The Flight*: heights, aerial photographs and buildings © swisstopo (Source: Federal Office of Topography swisstopo). Ray tracing in *The Flight*: Intel Embree (Apache 2.0). Land in *One Earth*: Iceland's heights from ArcticDEM, DEMs courtesy of the Polar Geospatial Center (CC BY 4.0); Hawaii's heights from USGS 3DEP (public domain); other heights: Copernicus GLO-30 DEM, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; colours: contains modified Copernicus Sentinel data. Night lights, sea colour and cloud map: NASA Earth pictures, from the three-globe package (MIT).
