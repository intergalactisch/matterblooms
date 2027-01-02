// What the calculated films share: work over several threads, smooth steps, noise, and pictures going out.
#![allow(dead_code)] // each film uses its part of it
use std::io::Write;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicUsize, Ordering};

pub type V3 = [f32; 3];
pub type V2 = [f32; 2];
pub const THREADS: usize = 10;

#[derive(Clone, Copy)]
pub struct Raw<T>(pub *mut T);
unsafe impl<T> Send for Raw<T> {}
unsafe impl<T> Sync for Raw<T> {}
impl<T: Copy> Raw<T> {
    /// # Safety: no two threads may write the same place.
    #[inline(always)]
    pub unsafe fn set(&self, i: usize, v: T) {
        *self.0.add(i) = v
    }
    #[inline(always)]
    pub unsafe fn get(&self, i: usize) -> T {
        *self.0.add(i)
    }
}
/// Splits 0..n over the threads.
pub fn par(n: usize, f: impl Fn(usize, usize) + Sync) {
    let step = n.div_ceil(THREADS * 3).max(1);
    let next = AtomicUsize::new(0);
    std::thread::scope(|s| {
        for _ in 0..THREADS {
            s.spawn(|| loop {
                let a = next.fetch_add(step, Ordering::Relaxed);
                if a >= n {
                    break;
                }
                f(a, (a + step).min(n));
            });
        }
    });
}
pub fn mix(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}
pub fn smooth(a: f32, b: f32, x: f32) -> f32 {
    let t = ((x - a) / (b - a)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}
pub fn hash(x: i32, y: i32) -> f32 {
    let mut h = (x.wrapping_mul(374761393) ^ y.wrapping_mul(668265263)) as u32;
    h = (h ^ h >> 13).wrapping_mul(1274126177);
    (h ^ h >> 16) as f32 / 4294967296.0
}
/// Soft noise between -1 and 1.
pub fn noise(x: f32, y: f32) -> f32 {
    let (i, j) = (x.floor(), y.floor());
    let (u, v) = (x - i, y - j);
    let (u, v) = (u * u * (3.0 - 2.0 * u), v * v * (3.0 - 2.0 * v));
    let (i, j) = (i as i32, j as i32);
    let a = mix(hash(i, j), hash(i + 1, j), u);
    let b = mix(hash(i, j + 1), hash(i + 1, j + 1), u);
    2.0 * mix(a, b, v) - 1.0
}
pub fn fbm(x: f32, y: f32, n: usize) -> f32 {
    let (mut s, mut a, mut x, mut y) = (0.0, 0.5, x, y);
    for _ in 0..n {
        s += a * noise(x, y);
        (x, y, a) = (x * 2.03 + 17.0, y * 2.03 + 5.0, a * 0.5);
    }
    s
}
pub fn unit(a: V3) -> V3 {
    let l = (a[0] * a[0] + a[1] * a[1] + a[2] * a[2]).sqrt().max(1e-9);
    a.map(|v| v / l)
}
/// A smooth line through points (x rising) that never swings past them.
pub fn table(t: &[[f32; 2]], x: f32) -> f32 {
    let n = t.len();
    let mut i = 0;
    while i + 2 < n && t[i + 1][0] < x {
        i += 1;
    }
    let slope = |i: usize| (t[i + 1][1] - t[i][1]) / (t[i + 1][0] - t[i][0]);
    let tan = |i: usize| {
        if i == 0 {
            slope(0)
        } else if i == n - 1 {
            slope(n - 2)
        } else {
            let (a, b) = (slope(i - 1), slope(i));
            if a * b <= 0.0 { 0.0 } else { 2.0 * a * b / (a + b) }
        }
    };
    if x < t[0][0] {
        return t[0][1] + (x - t[0][0]) * slope(0);
    }
    if x > t[n - 1][0] {
        return t[n - 1][1] + (x - t[n - 1][0]) * slope(n - 2);
    }
    let h = t[i + 1][0] - t[i][0];
    let u = (x - t[i][0]) / h;
    let (q, w) = (u * u, u * u * u);
    (2.0 * w - 3.0 * q + 1.0) * t[i][1] + (w - 2.0 * q + u) * h * tan(i) + (3.0 * q - 2.0 * w) * t[i + 1][1] + (w - q) * h * tan(i + 1)
}
/// A soft blur: twice a box, r places to each side.
pub fn blur(f: &mut [f32], w: usize, h: usize, r: f32) {
    if r < 0.3 {
        return;
    }
    let mut g = vec![0.0f32; f.len()];
    let whole = r.floor() as usize;
    let part = r - whole as f32;
    let all = 2.0 * r + 1.0;
    for _ in 0..2 {
        {
            let (s, d) = (&*f, Raw(g.as_mut_ptr()));
            let d = &d;
            par(h, |a, b| {
                for j in a..b {
                    let l = &s[j * w..(j + 1) * w];
                    let at = |i: isize| l[i.clamp(0, w as isize - 1) as usize];
                    let mut sum: f32 = (-(whole as isize)..=whole as isize).map(at).sum();
                    for i in 0..w as isize {
                        let e = at(i - whole as isize - 1) + at(i + whole as isize + 1);
                        unsafe { d.set(j * w + i as usize, (sum + part * e) / all) };
                        sum += at(i + whole as isize + 1) - at(i - whole as isize);
                    }
                }
            });
        }
        {
            let (s, d) = (&g, Raw(f.as_mut_ptr()));
            let d = &d;
            par(w, |a, b| {
                let m = b - a;
                let row = |j: isize| j.clamp(0, h as isize - 1) as usize * w + a;
                let mut sum = vec![0.0f32; m];
                for j in -(whole as isize)..=whole as isize {
                    for i in 0..m {
                        sum[i] += s[row(j) + i];
                    }
                }
                for j in 0..h as isize {
                    let (p, q, t) = (row(j - whole as isize - 1), row(j + whole as isize + 1), row(j - whole as isize));
                    for i in 0..m {
                        unsafe { d.set(j as usize * w + a + i, (sum[i] + part * (s[p + i] + s[q + i])) / all) };
                        sum[i] += s[q + i] - s[t + i];
                    }
                }
            });
        }
    }
}
/// Where the pictures go: a film (.mp4), or a picture each (a % in the name becomes the moment, in hundredths of a second).
pub struct Out {
    name: String,
    size: [usize; 2],
    pipe: Option<Child>,
    seed: u32,
}
impl Out {
    pub fn new(name: &str, size: [usize; 2], rate: f32) -> Self {
        let pipe = name.ends_with(".mp4").then(|| {
            Command::new(std::env::var("FFMPEG").unwrap_or("ffmpeg".into()))
                .args(["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", &format!("{}x{}", size[0], size[1]), "-r", &format!("{rate}"), "-i", "-", "-vf"])
                .arg("scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709")
                .args(["-c:v", "libx264", "-crf", "15", "-preset", "medium", "-threads", "3", "-movflags", "+faststart", name])
                .stdin(Stdio::piped())
                .spawn()
                .expect("ffmpeg")
        });
        Out { name: name.into(), size, pipe, seed: 5 }
    }
    /// One picture, in linear light.
    pub fn show(&mut self, t: f32, pic: &[V3]) {
        let mut rgb = Vec::with_capacity(pic.len() * 3);
        for c in pic {
            for v in c {
                self.seed ^= self.seed << 13;
                self.seed ^= self.seed >> 17;
                self.seed ^= self.seed << 5;
                // Bright light bends gently to white.
                let v = if *v > 0.8 { 0.8 + 0.2 * (1.0 - (-(v - 0.8) / 0.2).exp()) } else { v.max(0.0) };
                rgb.push((255.0 * v.powf(1.0 / 2.2) + self.seed as f32 / 4294967296.0).clamp(0.0, 255.0) as u8);
            }
        }
        if let Some(p) = self.pipe.as_mut() {
            p.stdin.as_mut().unwrap().write_all(&rgb).unwrap();
        } else {
            let mut o = std::fs::File::create(self.name.replace('%', &format!("{:04.0}", t * 100.0))).unwrap();
            write!(o, "P6 {} {} 255\n", self.size[0], self.size[1]).unwrap();
            o.write_all(&rgb).unwrap();
        }
    }
    pub fn end(mut self) {
        if let Some(mut p) = self.pipe.take() {
            drop(p.stdin.take());
            p.wait().unwrap();
        }
    }
}
/// What a field of `w` by `h` holds between its points.
pub fn between(f: &[f32], w: usize, h: usize, x: f32, y: f32) -> f32 {
    let (x, y) = (x.clamp(0.0, w as f32 - 1.01), y.clamp(0.0, h as f32 - 1.01));
    let o = x as usize + w * y as usize;
    mix(mix(f[o], f[o + 1], x.fract()), mix(f[o + w], f[o + w + 1], x.fract()), y.fract())
}
/// A chance between 0 and 1 that belongs to number `i`; every question `k`, 0 to 7, has one of its own.
pub fn chance(i: usize, k: usize) -> f32 {
    let mut x = (i as u64 * 8 + k as u64 + 1).wrapping_mul(0x9E37_79B9_7F4A_7C15);
    x = (x ^ (x >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    x = (x ^ (x >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    ((x ^ (x >> 31)) >> 40) as f32 / (1u64 << 24) as f32
}
