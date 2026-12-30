// Pure Rust WebAssembly Simulation & Pathfinding Core for Lembah Peninggalan.
// Zero external crates, zero heap allocations in hot pathfinding loops.

const MAX_GRID_CELLS: usize = 128 * 128; // 16,384 cells
// A cell may be re-pushed when a cheaper g is found, so the open-list heap needs headroom.
const HEAP_CAP: usize = MAX_GRID_CELLS * 4;
// A path can never be longer than the number of cells in the window.
const MAX_PATH_LEN: usize = MAX_GRID_CELLS;

static mut WALKABLE: [u8; MAX_GRID_CELLS] = [0; MAX_GRID_CELLS];
static mut CLOSED: [u8; MAX_GRID_CELLS] = [0; MAX_GRID_CELLS];
static mut BEST_G: [i32; MAX_GRID_CELLS] = [i32::MAX; MAX_GRID_CELLS];
static mut PARENT: [i32; MAX_GRID_CELLS] = [-1; MAX_GRID_CELLS];

// Binary min-heap buffers (flat, zero allocation)
static mut HEAP_IDX: [u16; HEAP_CAP] = [0; HEAP_CAP];
static mut HEAP_F: [i32; HEAP_CAP] = [0; HEAP_CAP];
static mut HEAP_G: [i32; HEAP_CAP] = [0; HEAP_CAP];

// Output path buffer: interleaved [x0, y0, x1, y1, ...]
static mut PATH_OUT: [i16; MAX_PATH_LEN * 2] = [0; MAX_PATH_LEN * 2];

#[no_mangle]
pub extern "C" fn get_walkable_ptr() -> *mut u8 {
    core::ptr::addr_of_mut!(WALKABLE) as *mut u8
}

#[no_mangle]
pub extern "C" fn get_path_out_ptr() -> *const i16 {
    core::ptr::addr_of!(PATH_OUT) as *const i16
}

#[inline(always)]
fn manhattan(ax: i32, ay: i32, bx: i32, by: i32) -> i32 {
    (ax - bx).abs() + (ay - by).abs()
}

/// Returns false (and pushes nothing) when the heap is full, instead of writing out of bounds.
#[inline(always)]
unsafe fn heap_push(len: &mut usize, idx: u16, f: i32, g: i32) -> bool {
    if *len >= HEAP_CAP {
        return false;
    }
    let mut i = *len;
    *len += 1;
    while i > 0 {
        let p = (i - 1) >> 1;
        if HEAP_F[p] <= f {
            break;
        }
        HEAP_IDX[i] = HEAP_IDX[p];
        HEAP_F[i] = HEAP_F[p];
        HEAP_G[i] = HEAP_G[p];
        i = p;
    }
    HEAP_IDX[i] = idx;
    HEAP_F[i] = f;
    HEAP_G[i] = g;
    true
}

#[inline(always)]
unsafe fn heap_pop(len: &mut usize) -> (u16, i32) {
    let top_idx = HEAP_IDX[0];
    let top_g = HEAP_G[0];
    *len -= 1;
    let n = *len;
    if n > 0 {
        let last_idx = HEAP_IDX[n];
        let last_f = HEAP_F[n];
        let last_g = HEAP_G[n];
        let mut i = 0;
        loop {
            let l = (i << 1) + 1;
            if l >= n {
                break;
            }
            let r = l + 1;
            let mut smallest = l;
            if r < n && HEAP_F[r] < HEAP_F[l] {
                smallest = r;
            }
            if last_f <= HEAP_F[smallest] {
                break;
            }
            HEAP_IDX[i] = HEAP_IDX[smallest];
            HEAP_F[i] = HEAP_F[smallest];
            HEAP_G[i] = HEAP_G[smallest];
            i = smallest;
        }
        HEAP_IDX[i] = last_idx;
        HEAP_F[i] = last_f;
        HEAP_G[i] = last_g;
    }
    (top_idx, top_g)
}

/// Runs zero-allocation A* on the WALKABLE buffer.
/// Returns the number of (x, y) waypoints written to PATH_OUT.
#[no_mangle]
pub extern "C" fn find_path_wasm(
    width: i32,
    height: i32,
    sx: i32,
    sy: i32,
    raw_tx: i32,
    raw_ty: i32,
    max_iters: i32,
) -> i32 {
    if width <= 0 || height <= 0 {
        return 0;
    }
    let total = (width * height) as usize;
    if total > MAX_GRID_CELLS {
        return 0;
    }
    if sx < 0 || sx >= width || sy < 0 || sy >= height {
        return 0;
    }

    let dirs: [(i32, i32); 4] = [(0, -1), (1, 0), (0, 1), (-1, 0)];

    unsafe {
        let mut tx = raw_tx;
        let mut ty = raw_ty;

        let in_bounds = |x: i32, y: i32| x >= 0 && x < width && y >= 0 && y < height;
        if !in_bounds(tx, ty) || WALKABLE[(ty * width + tx) as usize] != 1 {
            let mut best_dist = i32::MAX;
            let mut found = false;
            for &(dx, dy) in &dirs {
                let nx = raw_tx + dx;
                let ny = raw_ty + dy;
                if in_bounds(nx, ny) && WALKABLE[(ny * width + nx) as usize] == 1 {
                    let d = manhattan(sx, sy, nx, ny);
                    if d < best_dist {
                        best_dist = d;
                        tx = nx;
                        ty = ny;
                        found = true;
                    }
                }
            }
            if !found {
                return 0;
            }
        }

        if sx == tx && sy == ty {
            return 0;
        }

        for i in 0..total {
            CLOSED[i] = 0;
            BEST_G[i] = i32::MAX;
            PARENT[i] = -1;
        }

        let start_idx = (sy * width + sx) as usize;
        let goal_idx = (ty * width + tx) as usize;
        BEST_G[start_idx] = 0;

        let mut heap_len: usize = 0;
        heap_push(&mut heap_len, start_idx as u16, manhattan(sx, sy, tx, ty), 0);

        let mut iters = 0;
        let mut reached = false;

        while heap_len > 0 && iters < max_iters {
            iters += 1;
            let (cur_u16, cur_g) = heap_pop(&mut heap_len);
            let cur = cur_u16 as usize;
            if cur == goal_idx {
                reached = true;
                break;
            }
            if CLOSED[cur] == 1 {
                continue;
            }
            CLOSED[cur] = 1;

            let cx = (cur as i32) % width;
            let cy = (cur as i32) / width;

            for &(dx, dy) in &dirs {
                let nx = cx + dx;
                let ny = cy + dy;
                if nx < 0 || nx >= width || ny < 0 || ny >= height {
                    continue;
                }
                let n_idx = (ny * width + nx) as usize;
                if CLOSED[n_idx] == 1 || WALKABLE[n_idx] != 1 {
                    continue;
                }
                let ng = cur_g + 1;
                if ng < BEST_G[n_idx] {
                    BEST_G[n_idx] = ng;
                    PARENT[n_idx] = cur as i32;
                    heap_push(&mut heap_len, n_idx as u16, ng + manhattan(nx, ny, tx, ty), ng);
                }
            }
        }

        if !reached {
            return 0;
        }

        // Reconstruct backwards into PATH_OUT, then reverse.
        // If the chain is longer than the buffer, fail safely instead of returning a truncated
        // path whose first waypoint is far from the start (which would make agents walk through walls).
        let mut count: usize = 0;
        let mut cur = goal_idx as i32;
        while cur >= 0 && cur != start_idx as i32 {
            if count >= MAX_PATH_LEN {
                return 0;
            }
            let px = (cur % width) as i16;
            let py = (cur / width) as i16;
            PATH_OUT[count * 2] = px;
            PATH_OUT[count * 2 + 1] = py;
            count += 1;
            cur = PARENT[cur as usize];
        }
        if cur != start_idx as i32 {
            return 0;
        }

        // Reverse in place
        let mut left = 0;
        let mut right = count;
        while left + 1 < right {
            right -= 1;
            let lx = PATH_OUT[left * 2];
            let ly = PATH_OUT[left * 2 + 1];
            PATH_OUT[left * 2] = PATH_OUT[right * 2];
            PATH_OUT[left * 2 + 1] = PATH_OUT[right * 2 + 1];
            PATH_OUT[right * 2] = lx;
            PATH_OUT[right * 2 + 1] = ly;
            left += 1;
        }

        count as i32
    }
}

#[no_mangle]
pub extern "C" fn combine_considerations_wasm(ptr: *const f32, n: usize) -> f32 {
    if n == 0 || ptr.is_null() {
        return 0.0;
    }
    let slice = unsafe { core::slice::from_raw_parts(ptr, n) };
    let mut prod: f32 = 1.0;
    for &s in slice {
        if s <= 0.0 {
            return 0.0;
        }
        prod *= if s >= 1.0 { 1.0 } else { s };
    }
    if n == 1 {
        return prod;
    }
    let mod_factor = 1.0 - 1.0 / (n as f32);
    prod + (1.0 - prod) * mod_factor * prod
}
