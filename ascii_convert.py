#!/usr/bin/env python3
"""
ascii_convert.py — Convertisseur Images, Vidéos & GIFs en ASCII + effets Pryzm (moteur leo.code.art)

Reprend fidèlement le pipeline de rendu de leo-code-art.vercel.app :
  - Atlas de glyphes 8x12 rendu avec IBMPlexMono-Medium.ttf (stroke_width=2, gamma 0.7)
  - LUT de couleur Cyan/Mint Hero (dt) ou couleurs RGB originales (style waves.py)
  - Rampe de caractères Hero (" .:;i=+xvAX80#@") + dither spatial P(x, y)
  - Halo / Bloom bicouche en mode Screen (0.42 * near + 1.07 * far)

Et ajoute le support des images statiques (.png, .jpg, .webp, .bmp, .tif) ainsi que les effets Pryzm :
  - Retouches image (saturation, exposure, blur, filtres grayscale/sepia/warm/cool/invert)
  - Optics (aberration chromatique), Glass (fluted / mosaic / frosted), Waves, Pixelate,
    Dither Bayer / White, Halftone, Grain, et mode --no-ascii.

Dépendances : numpy, pillow (et ffmpeg dans le PATH pour les vidéos MP4/WebM/MOV)
"""

import argparse
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont

try:
    from scipy.ndimage import gaussian_filter as _scipy_gaussian
except ImportError:
    _scipy_gaussian = None

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}

RAMPS = {
    "leo-hero": " .:;i=+xvAX80#@",
    "leo-water": " .:-~=+*#%",
    "minimal": " .:+*#",
    "detailed": " .'\u0060^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
}

BAYER_4 = (
    np.array(
        [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]],
        dtype=np.float32,
    )
    + 0.5
) / 16.0


def _gaussian_1d(arr: np.ndarray, sigma: float, axis: int) -> np.ndarray:
    if sigma <= 0:
        return arr
    radius = max(1, int(math.ceil(3.0 * sigma)))
    x = np.arange(-radius, radius + 1, dtype=np.float32)
    kernel = np.exp(-0.5 * (x / sigma) ** 2)
    kernel /= kernel.sum()
    pad = [(0, 0)] * arr.ndim
    pad[axis] = (radius, radius)
    padded = np.pad(arr, pad, mode="edge")
    out = np.zeros_like(arr, dtype=np.float32)
    for i, w in enumerate(kernel):
        sl = [slice(None)] * arr.ndim
        sl[axis] = slice(i, i + arr.shape[axis])
        out += w * padded[tuple(sl)]
    return out


def gaussian_blur_rgb(arr: np.ndarray, sigma_y: float, sigma_x: float) -> np.ndarray:
    if _scipy_gaussian is not None:
        return _scipy_gaussian(arr, (sigma_y, sigma_x, 0))
    tmp = _gaussian_1d(arr.astype(np.float32), sigma_y, axis=0)
    return _gaussian_1d(tmp, sigma_x, axis=1)


def build_palette_lut(name: str) -> np.ndarray:
    m = np.linspace(0.0, 1.0, 128, dtype=np.float32)
    if name == "leo-mint":
        r = 8.0 + 238.0 * (m ** 3.15)
        g = 11.0 + 244.0 * (m ** 0.66)
        b = 13.0 + 225.0 * (m ** 0.69)
    elif name == "leo-warm":
        r = 12.0 + 243.0 * (m ** 0.62)
        g = 10.0 + 215.0 * (m ** 1.18)
        b = 8.0 + 185.0 * (m ** 2.85)
    elif name == "mono-white":
        v = 8.0 + 244.0 * (m ** 0.85)
        r, g, b = v, v, v
    elif name == "cyber-pink":
        r = 12.0 + 243.0 * (m ** 0.65)
        g = 8.0 + 210.0 * (m ** 2.55)
        b = 16.0 + 239.0 * (m ** 0.78)
    elif name == "pryzm-aurora":
        r = 18.0 + 220.0 * (m ** 1.85)
        g = 16.0 + 230.0 * (m ** 0.82)
        b = 35.0 + 220.0 * (m ** 0.58)
    else:
        raise ValueError(f"Palette inconnue : {name}")
    return np.clip(np.rint(np.stack([r, g, b], axis=-1)), 0, 255).astype(np.uint8)


def build_glyph_atlas(font_path: Path) -> np.ndarray:
    """Exact 8x12 IBM Plex Mono Medium glyph atlas from leo-code-art waves.py."""
    mono = ImageFont.truetype(str(font_path), 140)
    tile = np.zeros((128, 12, 8), np.uint8)
    for n in range(33, 127):
        plate = Image.new("L", (136, 192))
        ImageDraw.Draw(plate).text(
            (68, 140), chr(n), font=mono, anchor="ms", fill=255, stroke_width=2
        )
        box = plate.getbbox()
        if not box:
            continue
        ch = plate.crop(box)
        w = min(87, ch.width)
        h = min(128, ch.height)
        top = max(4, min(141 - h, box[1] - 15))
        if chr(n) in ".,'":
            top = 66
        if chr(n) in "-~+=*":
            top = (144 - h) // 2
        blank = Image.new("L", (96, 144))
        blank.paste(ch.resize((w, h), Image.Resampling.LANCZOS), ((96 - w) // 2, top))
        tile[n] = np.rint(
            255.0
            * (np.array(blank.resize((8, 12), Image.Resampling.BOX), dtype="f") / 255.0)
            ** 0.7
        )
    return tile


def apply_pryzm_preprocess(rgb: np.ndarray, args, frame_idx: int = 0) -> np.ndarray:
    """Applies Pryzm image adjustments, pixelate, glass, waves, aberration, dither, halftone."""
    im = Image.fromarray(rgb)
    h, w = rgb.shape[:2]

    if args.blur > 0:
        im = im.filter(ImageFilter.GaussianBlur(radius=args.blur))
    if abs(args.saturation - 1.0) > 1e-3:
        im = ImageEnhance.Color(im).enhance(max(0.0, args.saturation))
    if abs(args.exposure) > 1e-3:
        im = ImageEnhance.Brightness(im).enhance(max(0.0, 2.0 ** args.exposure))

    arr = np.asarray(im, dtype=np.float32)

    if args.filter == "grayscale":
        g = 0.2126 * arr[..., 0] + 0.7152 * arr[..., 1] + 0.0722 * arr[..., 2]
        arr = np.stack([g, g, g], axis=-1)
    elif args.filter == "sepia":
        r = np.clip(arr[..., 0] * 0.393 + arr[..., 1] * 0.769 + arr[..., 2] * 0.189, 0, 255)
        g = np.clip(arr[..., 0] * 0.349 + arr[..., 1] * 0.686 + arr[..., 2] * 0.168, 0, 255)
        b = np.clip(arr[..., 0] * 0.272 + arr[..., 1] * 0.534 + arr[..., 2] * 0.131, 0, 255)
        arr = np.stack([r, g, b], axis=-1)
    elif args.filter == "warm":
        arr[..., 0] = np.clip(arr[..., 0] * 1.12, 0, 255)
        arr[..., 2] = np.clip(arr[..., 2] * 0.88, 0, 255)
    elif args.filter == "cool":
        arr[..., 0] = np.clip(arr[..., 0] * 0.90, 0, 255)
        arr[..., 2] = np.clip(arr[..., 2] * 1.14, 0, 255)
    elif args.filter == "invert":
        arr = 255.0 - arr

    if args.pixelate and args.pixelate >= 4:
        blocks = int(args.pixelate)
        pw = blocks if w >= h else max(4, round(blocks * w / h))
        ph = blocks if h > w else max(4, round(blocks * h / w))
        small = Image.fromarray(arr.astype(np.uint8)).resize((pw, ph), Image.Resampling.BILINEAR)
        arr = np.asarray(small.resize((w, h), Image.Resampling.NEAREST), dtype=np.float32)

    if args.waves > 0 or (args.glass != "none" and args.glass_amount > 0):
        yy, xx = np.indices((h, w), dtype=np.float32)
        sx, sy = xx.copy(), yy.copy()
        shade = np.ones((h, w), dtype=np.float32)
        spec = np.zeros((h, w), dtype=np.float32)

        if args.waves > 0:
            dx = xx - w * 0.5
            dy = yy - h * 0.5
            dist = np.hypot(dx, dy) + 1e-3
            phase = -frame_idx * 0.25
            push = np.sin(dist * 0.06 + phase) * args.waves * min(w, h) * 0.04
            sx += (dx / dist) * push
            sy += (dy / dist) * push

        if args.glass == "fluted" and args.glass_amount > 0:
            strip_w = max(4.0, w / 24.0)
            u = ((xx % strip_w) / strip_w) * 2.0 - 1.0
            sx += np.sin(u * math.pi) * strip_w * 0.45 * args.glass_amount
            shade -= np.where(u < -0.65, 0.25 * ((-0.65 - u) / 0.35), 0.0)
            spec += np.where(u > 0.68, 35.0 * ((u - 0.68) / 0.32), 0.0)
        elif args.glass == "mosaic" and args.glass_amount > 0:
            cell = max(8.0, min(w, h) / 14.0)
            ux = ((xx % cell) / cell) * 2.0 - 1.0
            uy = ((yy % cell) / cell) * 2.0 - 1.0
            sx += np.sin(ux * math.pi) * cell * 0.38 * args.glass_amount
            sy += np.sin(uy * math.pi) * cell * 0.38 * args.glass_amount
        elif args.glass == "frosted" and args.glass_amount > 0:
            n1 = np.sin(xx * 0.09 + np.cos(yy * 0.08) * 2.0)
            n2 = np.cos(yy * 0.09 + np.sin(xx * 0.08) * 2.0)
            sx += n1 * args.glass_amount * 14.0
            sy += n2 * args.glass_amount * 14.0

        ix = np.clip(np.rint(sx).astype(np.int32), 0, w - 1)
        iy = np.clip(np.rint(sy).astype(np.int32), 0, h - 1)
        arr = np.clip(arr[iy, ix] * shade[..., None] + spec[..., None], 0, 255)

    if args.aberration > 0:
        shift = max(1, int(round(args.aberration * w * 0.015)))
        out = arr.copy()
        out[..., 0] = np.roll(arr[..., 0], shift, axis=1)
        out[..., 2] = np.roll(arr[..., 2], -shift, axis=1)
        arr = out

    if args.dither_mode in ("bayer", "white"):
        levels = max(2, int(args.dither_levels))
        step = 255.0 / (levels - 1)
        if args.dither_mode == "bayer":
            yy, xx = np.indices((h, w))
            thresh = BAYER_4[yy % 4, xx % 4][..., None]
        else:
            rng = np.random.default_rng(42 + frame_idx)
            thresh = rng.random((h, w, 1), dtype=np.float32)
        arr = np.clip(np.rint((arr + (thresh - 0.5) * step) / step) * step, 0, 255)

    if args.halftone and args.halftone >= 4:
        cell = int(args.halftone)
        canvas = Image.new("RGB", (w, h), (10, 12, 14))
        draw = ImageDraw.Draw(canvas)
        for ry, y in enumerate(range(cell // 2, h, cell)):
            x_shift = cell // 2 if (ry & 1) else 0
            for x in range(cell // 2 - x_shift, w, cell):
                cx = max(0, min(w - 1, x))
                cy = max(0, min(h - 1, y))
                r, g, b = arr[cy, cx]
                luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255.0
                rad = luma * cell * 0.45
                if rad >= 0.8:
                    draw.ellipse(
                        (x - rad, y - rad, x + rad, y + rad),
                        fill=(int(r), int(g), int(b)),
                    )
        arr = np.asarray(canvas, dtype=np.float32)

    return np.clip(np.rint(arr), 0, 255).astype(np.uint8)


def apply_grain(rgb: np.ndarray, amount: float, frame_idx: int = 0) -> np.ndarray:
    if amount <= 0:
        return rgb
    rng = np.random.default_rng(1337 + frame_idx)
    noise = rng.normal(0.0, amount * 140.0, size=rgb.shape[:2] + (1,)).astype(np.float32)
    return np.clip(rgb.astype(np.float32) + noise, 0, 255).astype(np.uint8)


def render_ascii_frame(
    rgb_small: np.ndarray,
    atlas: np.ndarray,
    ramp_codes: np.ndarray,
    lut: np.ndarray | None,
    dither_grid: np.ndarray | None,
    vignette_x: np.ndarray | None,
    contrast: float = 1.15,
    brightness: float = 0.0,
    threshold: float = 0.055,
    bloom: float = 1.0,
    invert: bool = False,
    bg_rgb: tuple[int, int, int] = (8, 9, 10),
) -> np.ndarray:
    rows, cols, _ = rgb_small.shape
    rf = rgb_small.astype(np.float32)
    luma = (0.2126 * rf[..., 0] + 0.7152 * rf[..., 1] + 0.0722 * rf[..., 2]) / 255.0
    if invert:
        luma = 1.0 - luma
    luma = np.clip((luma - 0.5) * contrast + 0.5 + brightness, 0.0, 1.0)
    if vignette_x is not None:
        luma = luma * vignette_x[None, :]

    if dither_grid is not None:
        metric = np.clip(luma * 0.95 + dither_grid, 0.0, 1.0)
    else:
        metric = np.clip(luma * 0.95, 0.0, 1.0)

    idx = np.floor(metric * (len(ramp_codes) - 1)).astype(np.int32)
    letters = ramp_codes[idx]
    mask = luma < threshold
    letters = np.where(mask, 32, letters)

    if lut is not None:
        lut_idx = np.rint(np.clip(luma * 1.13, 0.0, 1.0) * 127.0).astype(np.int32)
        ink = lut[lut_idx]
    else:
        boost = np.clip(luma * 1.15, 0.0, 1.0)[..., None]
        ink = np.clip(np.rint(rf * (0.4 + 0.85 * boost)), 0, 255).astype(np.uint8)

    ink = np.where(mask[..., None], 0, ink)

    cells = atlas[letters].astype(np.uint16)
    bg = np.array(bg_rgb, dtype=np.uint16)
    pix = (
        cells[..., None] * ink[:, :, None, None, :].astype(np.uint16)
        + (255 - cells[..., None]) * bg
        + 127
    ) // 255
    out_h, out_w = rows * 12, cols * 8
    paper = Image.fromarray(
        pix.astype(np.uint8).transpose(0, 2, 1, 3, 4).reshape(out_h, out_w, 3)
    )

    if bloom <= 0:
        return np.asarray(paper)

    light = (cells.mean(axis=(2, 3), dtype=np.float32) / 255.0)[..., None] * ink.astype(np.float32)
    near = gaussian_blur_rgb(light, 0.76, 1.14)
    far = gaussian_blur_rgb((light ** 2) / 255.0, 2.7, 4.05)
    halo = Image.fromarray(
        np.clip((0.42 * near + 1.07 * far) * bloom, 0, 255).astype(np.uint8)
    ).resize((out_w, out_h), Image.Resampling.BILINEAR)
    return np.asarray(ImageChops.screen(paper, halo))


def probe_video(path: Path) -> tuple[int, int, float]:
    cmd = [
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height,r_frame_rate",
        "-of", "json", str(path),
    ]
    info = json.loads(subprocess.check_output(cmd, text=True))
    stream = info["streams"][0]
    w, h = int(stream["width"]), int(stream["height"])
    num, den = stream["r_frame_rate"].split("/")
    fps = float(num) / float(den) if float(den) else 24.0
    return w, h, fps


def iter_gif_frames(path: Path, target_w: int, target_h: int):
    im = Image.open(path)
    n_frames = getattr(im, "n_frames", 1)
    for i in range(n_frames):
        im.seek(i)
        rgb = im.convert("RGB").resize((target_w, target_h), Image.Resampling.BILINEAR)
        yield np.asarray(rgb, dtype=np.uint8)


def iter_video_frames(path: Path, target_w: int, target_h: int, fps: float):
    cmd = [
        "ffmpeg", "-v", "error", "-i", str(path),
        "-vf", f"fps={fps},scale={target_w}:{target_h}:flags=bilinear",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1",
    ]
    frame_bytes = target_w * target_h * 3
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    try:
        while True:
            raw = proc.stdout.read(frame_bytes)
            if len(raw) < frame_bytes:
                break
            yield np.frombuffer(raw, dtype=np.uint8).reshape(target_h, target_w, 3)
    finally:
        proc.stdout.close()
        proc.wait()


def process_one_frame(rgb_work, cols, rows, atlas, ramp_codes, lut, dither_grid, vignette_x, args, frame_idx=0):
    pre = apply_pryzm_preprocess(rgb_work, args, frame_idx=frame_idx)
    if args.no_ascii:
        out = pre
    else:
        small = np.asarray(
            Image.fromarray(pre).resize((cols, rows), Image.Resampling.BILINEAR),
            dtype=np.uint8,
        )
        out = render_ascii_frame(
            small, atlas, ramp_codes, lut, dither_grid, vignette_x,
            contrast=args.contrast, brightness=args.brightness,
            threshold=args.threshold, bloom=args.bloom, invert=args.invert,
        )
    if args.grain > 0:
        out = apply_grain(out, args.grain, frame_idx=frame_idx)
    return out


def main():
    p = argparse.ArgumentParser(description="Convertit une image, vidéo ou GIF en ASCII + effets Pryzm (moteur leo.code.art)")
    p.add_argument("input", type=Path, help="Image (.png, .jpg, .webp, .bmp), vidéo (.mp4, .webm, .mov) ou GIF (.gif)")
    p.add_argument("-o", "--out", type=Path, required=True, help="Fichier de sortie (.png, .jpg, .webp, .mp4, ou .gif)")
    p.add_argument("--cols", type=int, default=138, help="Nombre de colonnes ASCII (défaut: 138)")
    p.add_argument("--fps", type=float, default=None, help="FPS de sortie (défaut: FPS source)")
    p.add_argument("--palette", choices=["leo-mint", "original-rgb", "leo-warm", "mono-white", "cyber-pink", "pryzm-aurora"], default="leo-mint")
    p.add_argument("--ramp", choices=list(RAMPS.keys()), default="leo-hero")
    p.add_argument("--bloom", type=float, default=1.0, help="Intensité du halo/bloom (défaut: 1.0)")
    p.add_argument("--contrast", type=float, default=1.15)
    p.add_argument("--brightness", type=float, default=0.0)
    p.add_argument("--threshold", type=float, default=0.055)
    p.add_argument("--vignette", action="store_true", help="Active la vignette latérale Hero (Dl)")
    p.add_argument("--no-dither", action="store_true", help="Désactive le dither spatial Leo")
    p.add_argument("--invert", action="store_true")
    p.add_argument("--at", type=float, default=None, help="Exporte uniquement une image à t secondes (pour vidéo/GIF)")

    # Pryzm options
    p.add_argument("--saturation", type=float, default=1.0, help="Saturation image Pryzm (défaut: 1.0)")
    p.add_argument("--exposure", type=float, default=0.0, help="Exposition image en stops (-2..2)")
    p.add_argument("--blur", type=float, default=0.0, help="Flou image en px")
    p.add_argument("--filter", choices=["none", "grayscale", "sepia", "warm", "cool", "invert"], default="none")
    p.add_argument("--aberration", type=float, default=0.0, help="Aberration chromatique Pryzm (0..1)")
    p.add_argument("--glass", choices=["none", "fluted", "mosaic", "frosted"], default="none", help="Distorsion verre Pryzm")
    p.add_argument("--glass-amount", type=float, default=0.55, help="Force de réfraction verre (0..1)")
    p.add_argument("--waves", type=float, default=0.0, help="Ondulations concentriques Pryzm (0..1)")
    p.add_argument("--pixelate", type=int, default=0, help="Quantification en blocs carrés (nb blocs côté long)")
    p.add_argument("--dither-mode", choices=["leo", "bayer", "white", "none"], default="leo")
    p.add_argument("--dither-levels", type=int, default=4, help="Niveaux couleur pour Bayer/White dither (2..16)")
    p.add_argument("--halftone", type=int, default=0, help="Trame Halftone (taille cellule en px, ex: 14)")
    p.add_argument("--grain", type=float, default=0.0, help="Grain argentique Pryzm (0..0.3)")
    p.add_argument("--no-ascii", action="store_true", help="Désactive l'ASCII (rendu pur effets Pryzm)")
    args = p.parse_args()

    font_path = Path(__file__).parent / "assets" / "IBMPlexMono-Medium.ttf"
    if not font_path.exists():
        sys.exit(f"Police introuvable : {font_path}")

    atlas = build_glyph_atlas(font_path)
    ramp_codes = np.array([ord(c) for c in RAMPS[args.ramp]], dtype=np.int32)
    lut = None if args.palette == "original-rgb" else build_palette_lut(args.palette)

    ext = args.input.suffix.lower()
    is_image = ext in IMAGE_EXTS
    is_gif = ext == ".gif"

    if is_image:
        im = Image.open(args.input).convert("RGB")
        src_w, src_h = im.size
        src_fps = 1.0
    elif is_gif:
        im = Image.open(args.input)
        src_w, src_h = im.size
        src_fps = 1000.0 / max(20, im.info.get("duration", 80))
    else:
        src_w, src_h, src_fps = probe_video(args.input)

    fps = args.fps or src_fps
    cols = args.cols
    rows = max(12, round(cols / ((src_w / src_h) * 1.5)))
    out_w, out_h = cols * 8, rows * 12

    if args.no_dither or args.dither_mode != "leo":
        dither_grid = None
    else:
        yy, xx = np.indices((rows, cols), dtype=np.float32)
        m = np.sin(xx * 34.1239 + yy * 109.573 + 7.53) * 48517.927
        dither_grid = (m - np.floor(m)) * 0.18 - 0.05

    if args.vignette:
        x = np.arange(cols, dtype=np.float32)
        vignette_x = np.clip((x - 3.0) / 29.0, 0.0, 1.0) * np.clip((cols - x) / 15.0, 0.0, 1.0)
    else:
        vignette_x = None

    has_spatial_fx = any([
        args.aberration > 0, args.glass != "none", args.waves > 0,
        args.pixelate > 0, args.halftone > 0, args.dither_mode in ("bayer", "white"),
        args.no_ascii,
    ])
    work_w, work_h = (out_w, out_h) if has_spatial_fx else (cols, rows)

    kind_label = "Image" if is_image else ("GIF" if is_gif else f"Vidéo @ {src_fps:.2f} fps")
    print(f"Source: {args.input.name} ({kind_label}, {src_w}x{src_h}) -> Grille {cols}x{rows} ({out_w}x{out_h}px)")

    if is_image or args.at is not None or args.out.suffix.lower() in IMAGE_EXTS:
        if is_image:
            rgb_work = np.asarray(im.resize((work_w, work_h), Image.Resampling.LANCZOS), dtype=np.uint8)
        elif is_gif:
            im = Image.open(args.input)
            idx = min(getattr(im, "n_frames", 1) - 1, max(0, int((args.at or 0.0) * src_fps)))
            im.seek(idx)
            rgb_work = np.asarray(im.convert("RGB").resize((work_w, work_h), Image.Resampling.BILINEAR), dtype=np.uint8)
        else:
            t = args.at or 0.0
            cmd = [
                "ffmpeg", "-v", "error", "-ss", str(t), "-i", str(args.input),
                "-frames:v", "1", "-vf", f"scale={work_w}:{work_h}:flags=bilinear",
                "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1",
            ]
            raw = subprocess.check_output(cmd)
            rgb_work = np.frombuffer(raw, dtype=np.uint8).reshape(work_h, work_w, 3)

        frame = process_one_frame(rgb_work, cols, rows, atlas, ramp_codes, lut, dither_grid, vignette_x, args, frame_idx=0)
        Image.fromarray(frame).save(args.out)
        print(f"Image enregistrée : {args.out}")
        return

    src_iter = iter_gif_frames(args.input, work_w, work_h) if is_gif else iter_video_frames(args.input, work_w, work_h, fps)

    if args.out.suffix.lower() == ".gif":
        pil_frames = []
        for i, rgb_work in enumerate(src_iter, 1):
            frame = process_one_frame(rgb_work, cols, rows, atlas, ramp_codes, lut, dither_grid, vignette_x, args, frame_idx=i)
            pil_frames.append(Image.fromarray(frame).convert("P", palette=Image.Palette.ADAPTIVE, colors=128))
            if i % 24 == 0:
                print(f"  {i} frames traitées...", flush=True)
        pil_frames[0].save(
            args.out, save_all=True, append_images=pil_frames[1:],
            duration=max(20, round(1000 / fps)), loop=0, optimize=True,
        )
        print(f"GIF enregistré : {args.out} ({len(pil_frames)} frames)")
        return

    cmd = [
        "ffmpeg", "-v", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{out_w}x{out_h}", "-r", str(fps),
        "-i", "pipe:0", "-an",
        "-c:v", "libx264", "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2",
        "-pix_fmt", "yuv420p", "-crf", "15", "-preset", "veryfast",
        "-movflags", "+faststart", str(args.out),
    ]
    count = 0
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
        for count, rgb_work in enumerate(src_iter, 1):
            frame = process_one_frame(rgb_work, cols, rows, atlas, ramp_codes, lut, dither_grid, vignette_x, args, frame_idx=count)
            proc.stdin.write(frame.tobytes())
            if count % 24 == 0:
                print(f"  {count} frames encodées...", flush=True)
    if proc.returncode:
        sys.exit("Échec FFmpeg")
    print(f"Vidéo enregistrée : {args.out} ({count} frames)")


if __name__ == "__main__":
    main()
