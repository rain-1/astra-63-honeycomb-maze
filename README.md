# Mneme

An open-ended first-person maze for learning a place by its sights and sounds. The constellation is optional. There is no timer or required route.

## Play on a PC

Open **Mneme.html** in a modern browser with WebGL 2 and hardware acceleration. All the assets are embedded. Click the view to capture the mouse. If capture is unavailable, drag or use the arrow keys.

| Action | Desktop | WebXR with thumbsticks |
|---|---|---|
| Switch between Diamond Torus and Hive | T or pause menu | Choose before entering |
| Walk or fly | WASD | Left stick |
| Look | Mouse or arrows | Head tracking |
| Turn | Mouse or arrows | Right stick left/right for 30° turns |
| Rise or descend in the Hive | Space / C, relative to the view | Right stick up/down |
| Roll left / right in the Hive | Hold Q / E (R also rolls right) | Natural head tilt |
| Level the view in the Hive | X | — |
| Log a floating miniature | F while looking at it | Right grip |
| Switch a nearby table lamp | Look at it and press E or click | Look at it and press the right trigger |
| Move faster | Left Shift | — |
| Pause or choose a seed | Esc or P | Exit the immersive session |
| Toggle holographic foil | H or pause menu | Set before entering |
| Toggle sound | M or speaker button | Set before entering |

The first world uses seed 1847. To revisit a layout, enter its seed in the pause menu. Lamp states are stored per seed in browser storage when available. Your location resets when you reload.

## Diamond Torus

[Fly straight into the torus](http://localhost:8080/#torus), press **T**, or choose **Enter the Diamond Torus** in the pause menu. A second T takes you to the original Hive.

Start at Solstice Gate and hold **W** without turning. Ten successive gold-framed crossings bring you back to the same gate after roughly 71 metres. Hold Shift for a faster trip. Try marking home with B before you leave. Its mark stays on and its star stays collected. The return counter counts arrivals back at home after a nonzero winding, so ducking into the next room and immediately reversing does not count.

At the centre of the gate, aim through a green or violet opening for another straight circuit. The blue openings lead into a seeded maze. All 500 rooms are connected. The torus has its own 24 stars per seed, including ten along the gold circuit. You can follow a route in either direction. An arbitrary heading can still meet a solid wall.

The chamber centres form a face-centred cubic lattice. Each even-sum integer triple modulo 10 identifies one room. Twelve nearest neighbours give twelve diamond faces. Flight uses a continuous position while chamber state uses the periodic identity, so crossing any combination of the three boundaries preserves the view, bank and discoveries. The three straight routes intersect at home and can also cross elsewhere. Additional paired diagonal steps allow independent windings around each Cartesian axis.

## First walk

Walk straight to the glowing hexagons for the Hive. Cyan rims mark passages through its square and hexagonal faces. Fly towards the centre of an opening. The gold face behind your arrival point leads back. If you get lost, the pause menu can return you to either starting point.

For the Observatory, turn left at the first crossing and follow the red runner two rooms west, then turn right and climb. The upper floor has cool light and star charts overhead.

## Learning the Hive

Use **Enter the honeycomb** in the pause menu or open [the direct entrance](http://localhost:8080/#hive). The Meridian is the arrival chamber. Its gold return gate leads to the Gallery.

The top left shows the district, height relative to the entrance, and a unique chamber name. A diagonal flight changes height by one level, while a vertical square passage changes it by two. Cyan outlines mark openings. Look at the outer trim to distinguish brass rising passages, steel horizontal passages and blue descending ones.

| Height | West | Centre and east |
|---|---|---|
| +1 to +4 | Glasswood · tree | The Caldera · volcano |
| 0 | The Sound · whale | Sun Court · sun |
| −1 to −4 | Nightfall · moon | Crane Garden · crane |

Listen for the regional chord and the two-note arrival sound. The second note changes with the sculpture. Press **B** or the right controller trigger anywhere in a chamber to toggle amber bands on its frames. You can spot these through adjoining passages. Marks persist with the maze seed when browser storage is available.

## Caverns and stars

The [Lantern Grove](http://localhost:8080/#grove) and [Astral Foundry](http://localhost:8080/#forge) each join 26 cells into one open volume. From the Meridian, go through the upper left or lower right diagonal opening, respectively, then fly north through the far square opening. You can also jump to either cavern from the pause menu. Trees and machinery have solid trunks, branches, shafts and rims. Leaves, lights and fine trim are decorative.

Fly through a rotating gold star to collect it. There are 24 per seed, including one in the Meridian and one inside each giant structure. Pause to see the outline fill in as you find the first 12. The other 12 light up the surrounding sky. Browser storage keeps the collection separate for each seed.

## Flying through landmarks

In seed 1847, 55 individual chambers have large freestanding landmarks. Another 52 cells form two vast caverns. From the Meridian, fly through the rotating brass wheel. Look up and left for a forked tree, down and left for a pair of jackal statues, or up and right for the engine. The Sound has ribbed tunnels and Crane Garden has shrine gates. Some chambers are deliberately left open.

Fly through the gaps or skirt the outside. The large forms register rounded collision shapes in Rust. Fine decorative elements, including hanging lights and leaf tips, can brush past you. Each moving wheel has a continuous solid rim and a permanently open centre. Cyan outlines on chamber walls still identify actual exits.

## Free flight and sightings

On desktop, the mouse and arrow keys turn with your current bank. You can pitch through a complete loop or roll upside down. X restores a level horizon while preserving your line of sight. Returning to the Gallery restores upright walking. WebXR keeps the headset in control of tilt.

Look for one animated miniature in each district. Some chambers have none. Start by looking slightly right at the striped balloon in The Meridian. Get within 3.4 metres, aim at it and press F. The pause menu’s **Field journal** records the first chamber where you logged each of the six types, saved separately per seed in local storage. Logging leaves the model in place. Miniatures are non-solid and disappear at close range so they cannot obstruct flight.

## VR

Serve the web directory on localhost with Python 3 and open [the game](http://localhost:8080) in a WebXR browser connected to a headset.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory web
```

On a standalone headset, serve that directory from an HTTPS origin trusted by the headset. Choose **Enter VR** from the pause menu when the browser reports immersive VR support. The implementation targets seated or stationary play with two tracked controllers. Physical movement away from the tracking origin does not move the collision body. Headset operation has not been verified on hardware.

## Development

Rust owns the seeded maze, adjacency, wall and furniture collision, stair elevation, portal transitions and movement. Two 9 × 9 grids share one stairwell. The Hive uses 125 lattice points and 64 body centres. Their Voronoi cells are truncated octahedra. The renderer builds nearby rooms with Three.js, uses Web Audio for ambience and provides keyboard, mouse and WebXR input.

The compiled WebAssembly and vendored Three.js r170 are included. To rebuild from the project root, use Rust with rustup and Python 3.

```sh
rustup target add wasm32-unknown-unknown
cargo test
cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/mneme.wasm web/
python3 package.py
# Optional integration test with Node 20.19 or later
node tests/monuments.mjs
```

The torus tests cover every face in eight seeded worlds and repeat six winding paths in the unwrapped coordinate system. The original maze tests check reciprocal paths and connectivity across 48 seeds, deterministic generation, and movement against every face of the default world. The stained glass, paintings and rug were generated for the game. Three.js and its geometry utility are covered by the license in web/THREE-LICENSE.


## Holographic materials

Press H to compare finishes on the engraved walls, stained glass and metalwork. The setting is stored locally. Foil colour depends on the observer, the simulated lights and the surface grooves. The shared lookup texture is generated once at startup and sampled independently for each eye. The cues for exits, marks and collectible stars retain their original colours.

The compact diffraction implementation in web/foil.js adapts the CIE colour matching fit and Bessel order efficiency from [Dmitry Kurash’s Holospot](https://github.com/dmitrykurash/holospot/tree/7ca9873f7834c4952df628fb26b85c78d9639c1d). The renderer uses a simplified three-order spectral lookup for fixed lighting, with its own groove directions and etched enamel shading. It does not use the full studio renderer or need an online connection. The MIT notice in web/HOLOSPOT-LICENSE is also included in the standalone HTML.
