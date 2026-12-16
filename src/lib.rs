// Directions in the cubic grid are north, east, south, west.
// The honeycomb is the Voronoi tessellation of a body-centred cubic lattice.
mod torus;
use std::cell::RefCell;
const DIR: [[i32; 3]; 14] = [
    [0, 0, -2],
    [2, 0, 0],
    [0, 0, 2],
    [-2, 0, 0],
    [0, 2, 0],
    [0, -2, 0],
    [1, 1, 1],
    [-1, 1, 1],
    [1, -1, 1],
    [-1, -1, 1],
    [1, 1, -1],
    [-1, 1, -1],
    [1, -1, -1],
    [-1, -1, -1],
];
const OPP: [usize; 14] = [2, 3, 0, 1, 5, 4, 13, 12, 11, 10, 9, 8, 7, 6];
const STAIR: usize = 47;
const GATE: usize = 58;
const START: usize = 76;
const SIZE: f32 = 5.6;
// The client submits room-local solid segments as it builds each landmark.
// Rounded ends keep a flyer sliding smoothly around joints and curved rims.
struct Capsule {
    a: [f32; 3],
    axis: [f32; 3],
    inv: f32,
    radius: f32,
}
impl Capsule {
    fn new(a: [f32; 3], b: [f32; 3], radius: f32) -> Self {
        let axis: [f32; 3] = std::array::from_fn(|k| b[k] - a[k]);
        let inv = 1. / axis.iter().map(|v| v * v).sum::<f32>().max(1e-8);
        Self {
            a,
            axis,
            inv,
            radius: radius + 0.145,
        }
    }
    fn slide(&self, p: &mut [f32; 3]) {
        let t = ((0..3)
            .map(|k| (p[k] - self.a[k]) * self.axis[k])
            .sum::<f32>()
            * self.inv)
            .clamp(0., 1.);
        let d: [f32; 3] = std::array::from_fn(|k| p[k] - self.a[k] - t * self.axis[k]);
        let r2 = d.iter().map(|v| v * v).sum::<f32>();
        if r2 >= self.radius * self.radius {
            return;
        }
        if r2 < 1e-10 {
            p[2] += self.radius;
            return;
        }
        let scale = self.radius / r2.sqrt() - 1.;
        for k in 0..3 {
            p[k] += d[k] * scale
        }
    }
}
#[derive(Default)]
struct Cell {
    pos: [i32; 3],
    solids: Vec<Capsule>,
    cavern: i32,
    seamless: u32,
    doors: u32,
    style: u32,
    adj: [Option<usize>; 14],
}
#[derive(Default)]
struct Game {
    cells: Vec<Cell>,
    at: usize,
    lift: [i32; 3],
    p: [f32; 3],
    seed: u32,
}
impl Cell {
    // Reserve a closed face for a relief. Never mount anything over a passage.
    fn exhibit(&self) -> Option<usize> {
        let start = if self.pos == [0, 0, 0] {
            0
        } else {
            self.style as usize % 14
        };
        (0..14)
            .map(|j| (start + j * 5) % 14)
            .find(|&d| self.doors >> d & 1 == 0)
    }
}
impl Game {
    fn rand(&mut self) -> u32 {
        let mut x = self.seed;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.seed = x;
        x
    }
    fn link(&mut self, i: usize, d: usize, j: usize) {
        self.cells[i].adj[d] = Some(j);
        self.cells[j].adj[OPP[d]] = Some(i);
    }
    fn open(&mut self, i: usize, d: usize) {
        let j = self.cells[i].adj[d].unwrap();
        self.cells[i].doors |= 1 << d;
        self.cells[j].doors |= 1 << OPP[d];
    }
    fn init(seed: u32) -> Self {
        let mut g = Game {
            at: START,
            p: [0., 0., 2.32],
            seed: seed.max(1),
            ..Default::default()
        };
        for y in 0..2 {
            for z in 0..9 {
                for x in 0..9 {
                    let style = g.rand();
                    g.cells.push(Cell {
                        pos: [x, y, z],
                        style,
                        ..Default::default()
                    });
                }
            }
        }
        for i in 0..162 {
            if i % 81 == STAIR {
                continue;
            }
            for (d, j) in [(1, i + 1), (2, i + 9)] {
                if j / 81 != i / 81 || d == 1 && j % 9 == 0 || j % 81 == STAIR || i == 49 && d == 2
                {
                    continue;
                }
                if (i == START - 1 || i == START) && d == 1 {
                    continue;
                }
                g.link(i, d, j)
            }
        }
        g.link(56, 0, STAIR);
        g.link(STAIR, 0, 119);
        // Keep the entrance axis and the branching crossroads legible in every seed.
        for (i, d) in [
            (START, 0),
            (67, 0),
            (67, 1),
            (67, 3),
            (66, 3),
            (65, 0),
            (56, 0),
            (STAIR, 0),
        ] {
            g.open(i, d)
        }
        // Two interleaved cubic grids. Start at the southernmost square face.
        for parity in 0..2 {
            for y in -2..=2 - parity {
                for z in -4..=0 - parity {
                    for x in -2..=2 - parity {
                        let style = g.rand();
                        g.cells.push(Cell {
                            pos: [2 * x + parity, 2 * y + parity, 2 * z + parity],
                            style,
                            ..Default::default()
                        });
                    }
                }
            }
        }
        g.cells.swap(162, 162 + 72);
        for i in 162..g.cells.len() {
            for (d, v) in DIR.iter().enumerate() {
                let target = std::array::from_fn(|k| g.cells[i].pos[k] + v[k]);
                if let Some(j) = (162..i).find(|&j| g.cells[j].pos == target) {
                    g.link(i, d, j)
                }
            }
        }
        g.link(GATE, 0, 162);
        g.open(GATE, 0);
        g.open(162, 10);
        g.open(162, 13);
        // Randomised depth-first carving with a few loops for alternate routes.
        let mut seen = vec![false; g.cells.len()];
        let mut stack = vec![START];
        seen[START] = true;
        while let Some(&i) = stack.last() {
            let options: Vec<_> = g.cells[i]
                .adj
                .iter()
                .enumerate()
                .filter_map(|(d, &j)| j.filter(|&j| !seen[j]).map(|j| (d, j)))
                .collect();
            if options.is_empty() {
                stack.pop();
                continue;
            }
            let (d, j) = options[g.rand() as usize % options.len()];
            g.open(i, d);
            seen[j] = true;
            stack.push(j)
        }
        for i in 0..g.cells.len() {
            for d in 0..14 {
                if g.cells[i].adj[d].is_some() && g.rand() % if i < 162 { 16 } else { 45 } == 0 {
                    g.open(i, d)
                }
            }
        }
        // Merge two clusters of the existing lattice. Keep a dividing cell
        // at their narrowest point, and retain every exterior maze link.
        for c in &mut g.cells[162..] {
            let [x, y, z] = c.pos;
            if c.pos == [0, 0, -4] {
                continue;
            }
            for (id, a) in [(1, -2), (2, 2)] {
                if (x - a).pow(2) + (y + a).pow(2) + (z + 4).pow(2) <= 8 {
                    c.cavern = id;
                }
            }
        }
        for i in 162..g.cells.len() {
            let id = g.cells[i].cavern;
            if id == 0 {
                continue;
            }
            for d in 0..14 {
                if let Some(j) = g.cells[i].adj[d] {
                    if g.cells[j].cavern == id {
                        g.cells[i].seamless |= 1 << d;
                        g.open(i, d);
                    }
                }
            }
        }
        g.open(162, 12);
        for i in 162..g.cells.len() {
            if matches!(g.cells[i].pos, [-1, 1, -1] | [1, -1, -1]) {
                g.open(i, 0);
            }
        }
        g
    }
    fn step(&mut self, delta: [f32; 3]) {
        let i = self.at;
        let c = &self.cells[i];
        let mut p = self.p;
        for k in 0..3 {
            p[k] += delta[k]
        }
        if i >= torus::FIRST {
            self.torus_step(p);
            return;
        }
        if i < 162 {
            p[1] = 0.;
            // Solid furniture along the rear wall and console tables.
            for d in 0..4 {
                let axis = if d % 2 == 0 { 2 } else { 0 };
                let sign = DIR[d][axis] as f32 / 2.;
                let open = c.doors >> d & 1 != 0;
                let table = has_table(i, c.style, d);
                let limit = if i == STAIR && axis == 0 {
                    1.0
                } else if open && p[2 - axis].abs() < 1.02 {
                    SIZE / 2.
                } else if !open && table && p[2 - axis].abs() < 1.15 {
                    1.96
                } else {
                    if open || i == START && d == 2 {
                        2.43
                    } else {
                        2.05
                    }
                };
                if p[axis] * sign > limit {
                    if limit == SIZE / 2. {
                        self.at = c.adj[d].unwrap();
                        p[axis] -= sign * SIZE;
                        if self.at == 162 {
                            p[2] = 3.55
                        }
                        break;
                    } else {
                        p[axis] = sign * limit
                    }
                }
            }
        } else {
            // Slide along closed faces. The narrow inset at each opening keeps
            // the player clear of the metal frame shared by neighbouring cells.
            let exhibit = if c.cavern == 0 { c.exhibit() } else { None };
            for _ in 0..4 {
                for solid in &c.solids {
                    solid.slide(&mut p)
                }
                for (d, v) in DIR.iter().enumerate() {
                    let n = v.map(|x| x as f32);
                    let norm = if d < 6 { 4. } else { 3. };
                    let dot = (0..3).map(|k| p[k] * n[k]).sum::<f32>();
                    let r2 = (0..3).map(|k| (p[k] - 2. * n[k]).powi(2)).sum::<f32>();
                    let open = c.seamless >> d & 1 != 0
                        || (c.doors >> d & 1 != 0 && r2 < if d < 6 { 1.65 } else { 5. });
                    let limit = 2. * norm
                        - if open {
                            0.
                        } else if exhibit == Some(d) {
                            // A metre of clearance for the recessed display and its visitor.
                            f32::sqrt(norm) * 1.05
                        } else {
                            0.44
                        };
                    if dot > limit {
                        if open {
                            self.at = c.adj[d].unwrap();
                            for k in 0..3 {
                                p[k] -= 4. * n[k]
                            }
                            if self.at == GATE {
                                p = [p[0].clamp(-0.9, 0.9), 0., -2.55]
                            }
                            self.p = p;
                            return;
                        }
                        for k in 0..3 {
                            p[k] -= n[k] * (dot - limit) / norm
                        }
                    }
                }
            }
        }
        self.p = p
    }
}
fn has_table(i: usize, s: u32, d: usize) -> bool {
    i == START && d == 1 || i != START && i != STAIR && s % 3 == 0 && d == ((s >> 4) % 4) as usize
}
thread_local! {static GAME:RefCell<Game>=RefCell::new(Game::default());}
#[no_mangle]
pub extern "C" fn init(seed: u32) -> usize {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        *g = Game::init(seed);
        let original = g.cells.len();
        g.build_torus();
        original
    })
}
#[no_mangle]
pub extern "C" fn info(i: usize, k: usize) -> i32 {
    GAME.with(|g| {
        let g = g.borrow();
        let c = &g.cells[i];
        match k {
            0..=2 => c.pos[k],
            3 => c.doors as i32,
            24 => c.cavern,
            25 => c.seamless as i32,
            23 => c.exhibit().map_or(-1, |d| d as i32),
            4 => c.style as i32,
            5..=8 => has_table(i, c.style, k - 5) as i32,
            _ => c.adj[k - 9].map_or(-1, |j| j as i32),
        }
    })
}
#[no_mangle]
pub extern "C" fn reset_solids(i: usize) {
    GAME.with(|g| g.borrow_mut().cells[i].solids.clear())
}
#[no_mangle]
pub extern "C" fn solid(i: usize, x: f32, y: f32, z: f32, u: f32, v: f32, w: f32, r: f32) {
    GAME.with(|g| {
        g.borrow_mut().cells[i]
            .solids
            .push(Capsule::new([x, y, z], [u, v, w], r))
    })
}
#[no_mangle]
pub extern "C" fn walk(x: f32, y: f32, z: f32) -> usize {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        g.step([x, y, z]);
        g.at
    })
}
#[no_mangle]
pub extern "C" fn position(k: usize) -> f32 {
    GAME.with(|g| {
        let g = g.borrow();
        let i = g.at;
        let v = g.p[k];
        if i >= torus::FIRST {
            return v + torus::SCALE * g.lift[k] as f32;
        }
        if i >= 162 {
            return v + 4. * g.cells[i].pos[k] as f32;
        }
        if k == 1 && i == STAIR {
            return (0.5 - g.p[2] / SIZE) * 4.;
        }
        v + g.cells[i].pos[k] as f32 * if k == 1 { 4. } else { SIZE }
    })
}
#[no_mangle]
pub extern "C" fn enter_torus() -> usize {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        g.at = torus::FIRST;
        g.lift = [0; 3];
        g.p = [-1.75, 0., 1.75];
        g.at
    })
}
#[no_mangle]
pub extern "C" fn centre(k: usize) -> i32 {
    GAME.with(|g| g.borrow().lift[k])
}
#[no_mangle]
pub extern "C" fn visit(id: i32) -> usize {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        let x = if id == 1 { -2 } else { 2 };
        g.at = g.cells.iter().position(|c| c.pos == [x, -x, -2]).unwrap();
        g.p = [0., 0., 2.3];
        g.at
    })
}
#[no_mangle]
pub extern "C" fn jump(fly: bool) {
    GAME.with(|g| {
        let mut g = g.borrow_mut();
        g.at = if fly { 162 } else { START };
        g.p = [0., 0., if fly { 3.08 } else { 2.32 }]
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn connected_and_reciprocal() {
        for seed in 1..=48 {
            let g = Game::init(seed);
            let mut seen = vec![false; g.cells.len()];
            let mut visit = vec![START];
            while let Some(i) = visit.pop() {
                if seen[i] {
                    continue;
                }
                seen[i] = true;
                let c = &g.cells[i];
                for (d, &back) in OPP.iter().enumerate() {
                    if c.doors >> d & 1 == 0 {
                        continue;
                    }
                    let j = c.adj[d].unwrap();
                    assert_eq!(g.cells[j].adj[back], Some(i));
                    assert_ne!(g.cells[j].doors >> back & 1, 0);
                    visit.push(j)
                }
            }
            // The upper half of the staircase shares a single cell with its base.
            assert_eq!(seen.iter().position(|v| !*v), Some(STAIR + 81));
            assert_eq!(seen.iter().filter(|v| !**v).count(), 1);
        }
    }
    #[test]
    fn every_passage_is_traversable() {
        let mut g = Game::init(1847);
        for i in 0..g.cells.len() {
            for (d, n) in DIR.iter().enumerate() {
                g.at = i;
                g.p = [0.; 3];
                for _ in 0..50 {
                    g.step(n.map(|x| x as f32 * 0.05));
                    if g.at != i {
                        break;
                    }
                }
                let expected = if g.cells[i].doors >> d & 1 == 1 {
                    g.cells[i].adj[d].unwrap()
                } else {
                    i
                };
                assert_eq!(g.at, expected, "cell {i} face {d}");
            }
        }
    }
    #[test]
    fn exhibits_have_solid_backing_and_clear_routes() {
        for seed in 1..=48 {
            let mut g = Game::init(seed);
            for i in 162..g.cells.len() {
                if g.cells[i].seamless == 16383 {
                    assert_ne!(g.cells[i].cavern, 0);
                    continue;
                }
                let face = g.cells[i].exhibit().unwrap();
                assert_eq!(g.cells[i].doors >> face & 1, 0);
                for (d, n) in DIR.iter().enumerate() {
                    if g.cells[i].doors >> d & 1 == 0 {
                        continue;
                    }
                    g.at = i;
                    g.p = [0.; 3];
                    for _ in 0..50 {
                        g.step(n.map(|x| x as f32 * 0.05));
                        if g.at != i {
                            break;
                        }
                    }
                    assert_eq!(g.at, g.cells[i].adj[d].unwrap());
                }
            }
        }
    }
    #[test]
    fn thick_landmark_blocks_but_allows_sliding_and_flight_through_gap() {
        let mut g = Game::init(1847);
        g.at = 162;
        for x in [-1., 1.] {
            g.cells[162]
                .solids
                .push(Capsule::new([x, -1., 0.], [x, 1., 0.], 0.24))
        }
        g.p = [1., 0., 1.];
        for _ in 0..15 {
            g.step([0., 0.04, -0.1])
        }
        assert!((g.p[2] - 0.385).abs() < 1e-4 && g.p[1] > 0.59);
        g.p = [0., 0., 1.];
        for _ in 0..20 {
            g.step([0., 0., -0.1])
        }
        assert!(g.p[2] < -0.99);
    }
    #[test]
    fn seamless_caverns() {
        let mut g = Game::init(1847);
        for id in [1, 2] {
            assert_eq!(g.cells.iter().filter(|c| c.cavern == id).count(), 26);
            let i = g
                .cells
                .iter()
                .position(|c| c.cavern == id && c.seamless == 16383)
                .unwrap();
            for d in 0..14 {
                g.at = i;
                g.p = [0.; 3];
                for _ in 0..48 {
                    g.step(DIR[d].map(|v| v as f32 * 0.05));
                    if g.at != i {
                        break;
                    }
                }
                assert_eq!(g.at, g.cells[i].adj[d].unwrap());
                assert_eq!(g.cells[g.at].cavern, id)
            }
            // Off-centre crossing where a normal square doorway would stop us.
            g.at = i;
            g.p = [1.57, 0., 3.9];
            g.step([0., 0., 0.11]);
            assert_eq!(g.at, g.cells[i].adj[2].unwrap());
        }
    }
    #[test]
    fn reproducible() {
        let maze = |seed| {
            Game::init(seed)
                .cells
                .iter()
                .map(|c| c.doors)
                .collect::<Vec<_>>()
        };
        assert_eq!(maze(12), maze(12));
        assert_ne!(maze(12), maze(13));
    }
}
