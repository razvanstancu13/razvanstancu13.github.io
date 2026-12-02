/*
 * Image operations of IguanaPhotoEditor, ported from pack1/Operations.java and
 * pack1/AbsHistogram.java.
 *
 * Every function takes an image { width, height, data } (data = RGBA bytes, the
 * layout of a canvas ImageData, always opaque) and returns a new one.
 * No DOM access, so this file also runs in Node and in workers.
 */
(function () {
  'use strict';

  const fround = Math.fround;

  /** New opaque black image. */
  function create(width, height) {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 3; i < data.length; i += 4) data[i] = 255;
    return { width, height, data };
  }

  /** Applies fn(value) to every colour component through a lookup table. */
  function lookup(img, fn) {
    const table = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) table[i] = fn(i);
    const out = create(img.width, img.height);
    const src = img.data, dst = out.data;
    for (let i = 0; i < src.length; i += 4) {
      dst[i] = table[src[i]];
      dst[i + 1] = table[src[i + 1]];
      dst[i + 2] = table[src[i + 2]];
    }
    return out;
  }

  /** Builds an image by asking map(x, y) for the source pixel index, or -1 for black. */
  function remap(img, width, height, map) {
    const out = create(width, height);
    const src = new Uint32Array(img.data.buffer, img.data.byteOffset, img.width * img.height);
    const dst = new Uint32Array(out.data.buffer);
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i++) {
        const s = map(x, y);
        if (s >= 0) dst[i] = src[s];
      }
    }
    return out;
  }

  // --- Colour -----------------------------------------------------------------

  /** Plain average of the three components. */
  function grayscale(img) {
    const out = create(img.width, img.height);
    const src = img.data, dst = out.data;
    for (let i = 0; i < src.length; i += 4) {
      dst[i] = dst[i + 1] = dst[i + 2] = Math.floor((src[i] + src[i + 1] + src[i + 2]) / 3);
    }
    return out;
  }

  // sRGB component -> linear light
  const LINEAR = new Float64Array(256);
  for (let i = 0; i < 256; i++) {
    const c = i / 255;
    LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  /** Linear-light luminance: what Java's conversion to CS_GRAY stores, hence "darker". */
  function grayscaleDarker(img) {
    const out = create(img.width, img.height);
    const src = img.data, dst = out.data;
    for (let i = 0; i < src.length; i += 4) {
      const y = 0.2225 * LINEAR[src[i]] + 0.7169 * LINEAR[src[i + 1]] + 0.0606 * LINEAR[src[i + 2]];
      dst[i] = dst[i + 1] = dst[i + 2] = Math.round(y * 255);
    }
    return out;
  }

  function invert(img) {
    return lookup(img, v => 255 - v);
  }

  /** Inverts one component: 0 = red, 1 = green, 2 = blue. */
  function invertChannel(img, channel) {
    const out = { width: img.width, height: img.height, data: img.data.slice() };
    for (let i = channel; i < out.data.length; i += 4) out.data[i] = 255 - out.data[i];
    return out;
  }

  function posterize(img) {
    return lookup(img, v => v - (v % 32));
  }

  function adjustColors(img, r, g, b) {
    const out = create(img.width, img.height);
    const src = img.data, dst = out.data; // dst clamps to 0..255
    for (let i = 0; i < src.length; i += 4) {
      dst[i] = src[i] + r;
      dst[i + 1] = src[i + 1] + g;
      dst[i + 2] = src[i + 2] + b;
    }
    return out;
  }

  /** Brightness offset first, then contrast scale; each step truncates and clamps. */
  function contrastBrightness(img, scale, offset) {
    const s = fround(scale), o = fround(offset);
    const clamp = v => Math.max(0, Math.min(255, Math.trunc(v)));
    return lookup(img, v => clamp(fround(clamp(fround(v + o)) * s)));
  }

  function sepia(img, intensity) {
    const DEPTH = 20;
    const out = create(img.width, img.height);
    const src = img.data, dst = out.data;
    for (let i = 0; i < src.length; i += 4) {
      const gray = Math.floor((src[i] + src[i + 1] + src[i + 2]) / 3);
      dst[i] = gray + DEPTH * 2 + 14;
      dst[i + 1] = gray + DEPTH;
      dst[i + 2] = gray - intensity;
    }
    return out;
  }

  const ANAGLYPH_SHIFT = 10;

  /** Red/cyan 3D image from the picture and a copy shifted 10 px; the result is 10 px narrower. */
  function anaglyph(img) {
    const w = img.width - ANAGLYPH_SHIFT, h = img.height;
    if (w < 1) throw new RangeError('Image is too narrow');
    const out = create(w, h);
    const src = img.data, dst = out.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = (y * img.width + x) * 4;       // right eye
        const l = r + ANAGLYPH_SHIFT * 4;        // left eye
        const o = (y * w + x) * 4;
        const lr = src[l], lg = src[l + 1], lb = src[l + 2];
        const rr = src[r], rg = src[r + 1], rb = src[r + 2];
        dst[o] = Math.trunc(0.456100 * lr + 0.500484 * lg + 0.176381 * lb
          - 0.0434706 * rr - 0.0879388 * rg - 0.00155529 * rb);
        dst[o + 1] = Math.trunc(-0.0400822 * lr - 0.0378246 * lg - 0.0157589 * lb
          + 0.378476 * rr + 0.73364 * rg - 0.0184503 * rb);
        dst[o + 2] = Math.trunc(-0.0152161 * lr - 0.0205971 * lg - 0.00546856 * lb
          - 0.0721527 * rr - 0.112961 * rg + 1.2264 * rb);
      }
    }
    return out;
  }

  // --- Filters ----------------------------------------------------------------

  const NINTH = 1 / 9;
  const BLUR = [NINTH, NINTH, NINTH, NINTH, NINTH, NINTH, NINTH, NINTH, NINTH];
  const SHARPEN = [0, -1, 0, -1, 5, -1, 0, -1, 0];
  const EDGE = {
    sobel: [1, 2, 1, 0, 0, 0, -1, -2, -1],
    laplace: [0, 1, 0, 1, -4, 1, 0, 1, 0],
    kirsch: [3, 3, 3, 3, 0, 3, -5, -5, -5],
    prewitt: [1, 1, 1, 0, 0, 0, -1, -1, -1]
  };

  /**
   * 3x3 convolution, as java.awt.image.ConvolveOp (the kernel is rotated by 180 degrees).
   * keepEdges: border pixels are copied (EDGE_NO_OP), otherwise black (EDGE_ZERO_FILL).
   */
  function convolve3x3(img, kernel, keepEdges) {
    const { width: w, height: h, data: src } = img;
    const out = keepEdges ? { width: w, height: h, data: src.slice() } : create(w, h);
    const dst = out.data;
    const [k8, k7, k6, k5, k4, k3, k2, k1, k0] = kernel;
    const row = w * 4;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = (y * w + x) * 4;
        for (let i = p; i < p + 3; i++) {
          const sum = k0 * src[i - row - 4] + k1 * src[i - row] + k2 * src[i - row + 4]
            + k3 * src[i - 4] + k4 * src[i] + k5 * src[i + 4]
            + k6 * src[i + row - 4] + k7 * src[i + row] + k8 * src[i + row + 4];
          dst[i] = Math.floor(sum + 1e-6);
        }
      }
    }
    return out;
  }

  const blur = img => convolve3x3(img, BLUR, true);
  const sharpen = img => convolve3x3(img, SHARPEN, true);
  const edgeDetection = (img, operator) => convolve3x3(img, EDGE[operator], false);

  /**
   * Each component becomes the most frequent value in the (2n+1)x(2n+1) window
   * (lowest value wins ties). The histogram slides along the row instead of being
   * rebuilt for every pixel as in the applet; the result is the same.
   */
  function oilPainting(img, n) {
    const { width: w, height: h, data: src } = img;
    const out = create(w, h);
    const dst = out.data;
    const freq = new Int32Array(256);
    for (let c = 0; c < 3; c++) {
      for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - n), y1 = Math.min(h - 1, y + n);
        const column = (x, delta) => {
          if (x < 0 || x >= w) return;
          for (let j = y0; j <= y1; j++) freq[src[(j * w + x) * 4 + c]] += delta;
        };
        freq.fill(0);
        for (let x = 0; x < n; x++) column(x, 1);
        for (let x = 0; x < w; x++) {
          column(x + n, 1);
          column(x - n - 1, -1);
          let max = 0, best = 0;
          for (let v = 0; v < 256; v++) {
            if (freq[v] > max) { max = freq[v]; best = v; }
          }
          dst[(y * w + x) * 4 + c] = best;
        }
      }
    }
    return out;
  }

  // --- Geometry ---------------------------------------------------------------

  function rotate180(img) {
    const { width: w, height: h } = img;
    return remap(img, w, h, (x, y) => (h - 1 - y) * w + (w - 1 - x));
  }

  function rotate90Left(img) {
    const { width: w, height: h } = img;
    return remap(img, h, w, (x, y) => x * w + (w - 1 - y));
  }

  function rotate90Right(img) {
    const { width: w, height: h } = img;
    return remap(img, h, w, (x, y) => (h - 1 - x) * w + y);
  }

  /** Rotates inside the image (same size, corners cut, black background). */
  function rotate(img, degrees) {
    const { width: w, height: h } = img;
    const a = degrees * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
    return remap(img, w, h, (x, y) => {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const sx = Math.floor(cos * dx + sin * dy + cx);
      const sy = Math.floor(-sin * dx + cos * dy + cy);
      return sx >= 0 && sy >= 0 && sx < w && sy < h ? sy * w + sx : -1;
    });
  }

  function flipHorizontal(img) {
    const { width: w, height: h } = img;
    return remap(img, w, h, (x, y) => y * w + (w - 1 - x));
  }

  function flipVertical(img) {
    const { width: w, height: h } = img;
    return remap(img, w, h, (x, y) => (h - 1 - y) * w + x);
  }

  /** Bicubic resize (a = -0.5), edge pixels repeated. */
  function resize(img, newW, newH) {
    const { width: w, height: h, data: src } = img;
    const out = create(newW, newH);
    const dst = out.data;
    const cubic = t => {
      t = Math.abs(t);
      if (t < 1) return (1.5 * t - 2.5) * t * t + 1;
      if (t < 2) return ((-0.5 * t + 2.5) * t - 4) * t + 2;
      return 0;
    };
    // For each output coordinate: 4 source positions and 4 weights.
    const axis = (size, newSize) => {
      const pos = new Int32Array(newSize * 4), weight = new Float64Array(newSize * 4);
      for (let i = 0; i < newSize; i++) {
        const s = (i + 0.5) * size / newSize - 0.5, base = Math.floor(s);
        for (let k = 0; k < 4; k++) {
          const p = base - 1 + k;
          pos[i * 4 + k] = Math.max(0, Math.min(size - 1, p));
          weight[i * 4 + k] = cubic(s - p);
        }
      }
      return { pos, weight };
    };
    const ax = axis(w, newW), ay = axis(h, newH);
    for (let y = 0; y < newH; y++) {
      for (let x = 0; x < newW; x++) {
        let r = 0, g = 0, b = 0;
        for (let j = y * 4; j < y * 4 + 4; j++) {
          const rowStart = ay.pos[j] * w, wy = ay.weight[j];
          for (let i = x * 4; i < x * 4 + 4; i++) {
            const k = wy * ax.weight[i], p = (rowStart + ax.pos[i]) * 4;
            r += k * src[p];
            g += k * src[p + 1];
            b += k * src[p + 2];
          }
        }
        const o = (y * newW + x) * 4;
        dst[o] = r; // the clamped array rounds
        dst[o + 1] = g;
        dst[o + 2] = b;
      }
    }
    return out;
  }

  /** Geometric inversion in a circle of radius k around the centre, mirrored outside the image. */
  function inversion(img, k) {
    const { width: w, height: h } = img;
    const xc = Math.floor(w / 2), yc = Math.floor(h / 2);
    const wrap = (v, size) => {
      const turns = Math.floor(v / size);
      v -= turns * size;
      return turns % 2 !== 0 ? size - 1 - v : v;
    };
    return remap(img, w, h, (x, y) => {
      const dx = x - xc, dy = y - yc, d = dx * dx + dy * dy;
      if (d === 0) return yc * w + xc;
      const xn = xc + Math.trunc(k * k * dx / d);
      const yn = yc + Math.trunc(k * k * dy / d);
      return wrap(yn, h) * w + wrap(xn, w);
    });
  }

  /** Size of the sheared image, so callers can reject it before it is built. */
  function shearSize(img, shx, shy) {
    if (shx * shy === 1) return { width: img.width, height: img.height };
    return { width: img.width + shx * img.height, height: img.height + shy * img.width };
  }

  /** Shear with integer factors >= 0. A non-invertible shear (1, 1) leaves the image as it is. */
  function shear(img, shx, shy) {
    const { width: w, height: h } = img;
    if (shx * shy === 1) { shx = 0; shy = 0; }
    const size = shearSize(img, shx, shy);
    const det = 1 - shx * shy;
    return remap(img, size.width, size.height, (x, y) => {
      const px = x + 0.5, py = y + 0.5;
      const sx = Math.floor((px - shx * py) / det);
      const sy = Math.floor((py - shy * px) / det);
      return sx >= 0 && sy >= 0 && sx < w && sy < h ? sy * w + sx : -1;
    });
  }

  /**
   * General linear transform, applied forward pixel by pixel as in the applet:
   *   x' = a1*x + b1*y + c1,  y' = a2*x + b2*y + c2
   * around the upper left corner (centered = false) or the image centre.
   */
  function linearTransform(img, [a1, b1, c1, a2, b2, c2], centered) {
    const { width: w, height: h } = img;
    const out = create(w, h);
    const src = new Uint32Array(img.data.buffer, img.data.byteOffset, w * h);
    const dst = new Uint32Array(out.data.buffer);
    const ox = centered ? Math.floor(w / 2) : 0, oy = centered ? Math.floor(h / 2) : 0;
    const f = fround;
    const apply = (a, b, c, i, j, o) =>
      Math.trunc(f(f(f(f(a * i) + f(b * j)) + c) + o));
    a1 = f(a1); b1 = f(b1); c1 = f(c1); a2 = f(a2); b2 = f(b2); c2 = f(c2);
    for (let i = 0; i < w; i++) {
      for (let j = 0; j < h; j++) {
        const x = apply(a1, b1, c1, i - ox, j - oy, ox);
        const y = apply(a2, b2, c2, i - ox, j - oy, oy);
        if (x >= 0 && y >= 0 && x < w && y < h) dst[y * w + x] = src[j * w + i];
      }
    }
    return out;
  }

  function crop(img, x, y, w, h) {
    return remap(img, w, h, (i, j) => (y + j) * img.width + x + i);
  }

  globalThis.IguanaOperations = {
    create, crop,
    grayscale, grayscaleDarker, invert, invertChannel, posterize,
    adjustColors, contrastBrightness, sepia, anaglyph,
    blur, sharpen, edgeDetection, oilPainting,
    rotate180, rotate90Left, rotate90Right, rotate, flipHorizontal, flipVertical,
    resize, inversion, shear, shearSize, linearTransform
  };
})();
