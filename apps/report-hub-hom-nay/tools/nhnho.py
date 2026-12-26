"""Tách nền ảnh nhỏ do nhnho.cjs chụp: ANH=<thư mục> python3 tools/nhnho.py (chạy ở thư mục app)"""
import glob, numpy as np, os
from PIL import Image
for f in sorted(glob.glob(os.environ["ANH"] + "/nh-*.trang.png")):
    k = os.path.basename(f)[:-10]; W = np.asarray(Image.open(f).convert("RGB")).astype(float); B = np.asarray(Image.open(os.environ["ANH"] + f"/{k}.toi.png").convert("RGB")).astype(float)
    tr, toi = np.array([255., 255., 255.]), np.array([0., 12.75, 20.4]); a = 1 - np.clip(((W - B) / (tr - toi)).mean(2), 0, 1); a[a < .012] = 0
    F = np.where(a[..., None] > 0, (B - toi * (1 - a[..., None])) / np.maximum(a[..., None], 1e-3), 0); O = np.dstack([np.clip(F, 0, 255), a * 255]).round().astype("uint8")
    # thu nhỏ có nhân trước độ trong để mép không bị viền
    i = Image.fromarray(O, "RGBA"); P = np.asarray(i).astype(float); P[..., :3] *= P[..., 3:] / 255; c = [Image.fromarray(P[..., j].astype("float32"), "F").resize((320, 272), Image.LANCZOS) for j in range(4)]; Q = np.dstack([np.asarray(x) for x in c]); al = np.clip(Q[..., 3:], 0, 255); rgb = np.where(al > .5, Q[..., :3] / np.maximum(al, .5) * 255, 0)
    Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al]).round().astype("uint8"), "RGBA").save(f"img/{k}.webp", quality=86, method=6, alpha_quality=90); print(k, os.path.getsize(f"img/{k}.webp"))
