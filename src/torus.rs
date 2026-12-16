// The even-sum sublattice of Z³ is FCC. Its Voronoi cell is a rhombic
// dodecahedron. Quotient by 10Z³, keeping an unwrapped centre for rendering.
use super::{Cell, Game};
pub const FIRST: usize = 351;
pub const N: i32 = 10;
pub const SCALE: f32 = 5.0;
pub const DIR: [[i32; 3]; 12] = [
    [1, 0, -1],
    [-1, 0, 1],
    [1, 0, 1],
    [-1, 0, -1],
    [0, 1, -1],
    [0, -1, 1],
    [0, 1, 1],
    [0, -1, -1],
    [1, 1, 0],
    [-1, -1, 0],
    [1, -1, 0],
    [-1, 1, 0],
];
fn index([x, y, z]: [i32; 3]) -> usize {
    FIRST + ((z.rem_euclid(N) * N + y.rem_euclid(N)) * N + x.rem_euclid(N)) as usize / 2
}
impl Game {
    pub fn build_torus(&mut self) {
        debug_assert_eq!(self.cells.len(), FIRST);
        for z in 0..N {
            for y in 0..N {
                for x in 0..N {
                    if (x + y + z) % 2 != 0 {
                        continue;
                    }
                    let pos = [x, y, z];
                    let adj = std::array::from_fn(|d| {
                        DIR.get(d)
                            .map(|v| index(std::array::from_fn(|k| pos[k] + v[k])))
                    });
                    let style = self.rand();
                    self.cells.push(Cell {
                        pos,
                        adj,
                        style,
                        ..Default::default()
                    })
                }
            }
        }
        // Preserve the three non-contractible straight courses through home.
        for d in [0, 2, 4] {
            let mut i = FIRST;
            for _ in 0..N {
                self.carve(i, d);
                self.cells[i].seamless |= 3 << d;
                i = self.cells[i].adj[d].unwrap();
            }
        }
        // One winding in each Cartesian direction is also possible via paired
        // diagonal steps. These paths generate the full translation group.
        for (a, b) in [(0, 2), (4, 6), (0, 3)] {
            let mut i = FIRST;
            for j in 0..N {
                let d = if j % 2 == 0 { a } else { b };
                self.carve(i, d);
                i = self.cells[i].adj[d].unwrap();
            }
        }
        let mut stack = vec![FIRST];
        let mut seen = vec![false; self.cells.len()];
        seen[FIRST] = true;
        while let Some(&i) = stack.last() {
            let mut options = [0; 12];
            let mut count = 0;
            for d in 0..12 {
                if !seen[self.cells[i].adj[d].unwrap()] {
                    options[count] = d;
                    count += 1
                }
            }
            if count == 0 {
                stack.pop();
                continue;
            }
            let d = options[self.rand() as usize % count];
            self.carve(i, d);
            let j = self.cells[i].adj[d].unwrap();
            seen[j] = true;
            stack.push(j)
        }
        for i in FIRST..self.cells.len() {
            for d in (0..12).step_by(2) {
                if self.rand() % 16 == 0 {
                    self.carve(i, d)
                }
            }
        }
    }
    fn carve(&mut self, i: usize, d: usize) {
        let j = self.cells[i].adj[d].unwrap();
        self.cells[i].doors |= 1 << d;
        self.cells[j].doors |= 1 << (d ^ 1)
    }
    pub fn torus_step(&mut self, mut p: [f32; 3]) {
        let c = &self.cells[self.at];
        for _ in 0..4 {
            for (d, v) in DIR.iter().enumerate() {
                let n = v.map(|x| x as f32);
                let dot = (0..3).map(|k| p[k] * n[k]).sum::<f32>();
                if dot < SCALE - 0.49 {
                    continue;
                }
                // Face diagonals have half-lengths SCALE/√2 and SCALE/2.
                let short = (0..3).find(|&k| v[k] == 0).unwrap();
                let a = (short + 1) % 3;
                let b = (short + 2) % 3;
                let rho = ((p[a] * n[a] - p[b] * n[b]).abs() + 2. * p[short].abs()) / SCALE;
                let open = c.doors >> d & 1 != 0 && rho < 0.74;
                if open && dot > SCALE {
                    self.at = c.adj[d].unwrap();
                    for k in 0..3 {
                        p[k] -= SCALE * n[k];
                        self.lift[k] += v[k]
                    }
                    self.p = p;
                    return;
                }
                if !open {
                    let inset = if c.doors >> d & 1 == 0 { 0.49 } else { 0.31 };
                    let over = (dot - SCALE + inset).max(0.) * 0.5;
                    for k in 0..3 {
                        p[k] -= over * n[k]
                    }
                }
            }
        }
        self.p = p
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn periodic_lattice() {
        for seed in 1..=8 {
            let mut g = Game::init(seed);
            g.build_torus();
            assert_eq!(g.cells.len() - FIRST, 500);
            let mut seen = std::collections::HashSet::new();
            let mut stack = vec![FIRST];
            while let Some(i) = stack.pop() {
                if !seen.insert(i) {
                    continue;
                }
                for (d, n) in DIR.iter().enumerate() {
                    let j = g.cells[i].adj[d].unwrap();
                    assert_eq!(g.cells[j].adj[d ^ 1], Some(i));
                    let open = g.cells[i].doors >> d & 1;
                    assert_eq!(open, g.cells[j].doors >> (d ^ 1) & 1);
                    if open == 1 {
                        stack.push(j)
                    }
                    g.at = i;
                    g.p = [0.; 3];
                    g.lift = g.cells[i].pos;
                    for _ in 0..32 {
                        g.step(n.map(|x| x as f32 * 0.1))
                    }
                    assert_eq!(g.at, if open == 1 { j } else { i });
                }
            }
            assert_eq!(seen.len(), 500);
        }
    }
    #[test]
    fn winding() {
        let mut g = Game::init(1847);
        g.build_torus();
        for (a, b, shift) in [
            (0, 2, [1, 0, 0]),
            (4, 6, [0, 1, 0]),
            (0, 3, [0, 0, -1]),
            (0, 0, DIR[0]),
            (2, 2, DIR[2]),
            (4, 4, DIR[4]),
        ] {
            g.at = FIRST;
            g.lift = [0; 3];
            g.p = [0.; 3];
            for lap in 1..=3 {
                for j in 0..N {
                    let dir = DIR[if j % 2 == 0 { a } else { b }];
                    for _ in 0..50 {
                        g.step(dir.map(|x| x as f32 * 0.1))
                    }
                }
                assert_eq!(g.at, FIRST);
                assert_eq!(g.lift, shift.map(|x| x * N * lap));
                assert!(g.p.iter().all(|v| v.abs() < 0.001));
            }
        }
    }
}
