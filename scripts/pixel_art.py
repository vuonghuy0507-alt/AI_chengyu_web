"""
Trình tạo sprite pixel cho 成语之洋 (Neo-Brutalism + Pixel).
Vẽ bằng khối hình cơ bản trên lưới, tự thêm viền đen 1px quanh mỗi hình,
rồi xuất components/pixel/sprites.ts (mảng chuỗi + bảng màu) và ảnh xem trước.
Chạy:  python3 scripts/pixel_art.py [preview.png]
"""
import json, math, sys

PAL = {
    "k": "#000000", "w": "#FFFFFF", "e": "#FFF8E7",
    "y": "#FFD23F", "Y": "#F4A300", "o": "#FF6B35", "O": "#C2410C",
    "b": "#1E90FF", "B": "#0B3D91", "c": "#00D4FF", "C": "#9FEFFF",
    "g": "#2ED573", "G": "#128C4A", "j": "#7BE495",
    "p": "#FF4D8D", "P": "#B3265E", "h": "#FF9AA2",
    "r": "#E63946", "R": "#8E1B24",
    "q": "#C68A4E", "x": "#A86B35", "t": "#8B5A2B", "T": "#5C3A1A",
    "M": "#F2C98B", "m": "#D9A066",
    "s": "#F6C9A0", "S": "#E0A77F",
    "l": "#DCE3EA", "d": "#9AA5B1", "D": "#5B6B7B", "n": "#1B2A4A",
    "u": "#6FA8DC", "U": "#3E6FB0", "v": "#9C27B0", "V": "#D6A2E8", "z": "#7B4FD1",
    "a": "#E8D3A8", "A": "#C9AE7C",
}

class Cv:
    def __init__(s, w, h):
        s.w, s.h = w, h
        s.g = [[None] * w for _ in range(h)]
        s.oy = 0  # dời toàn bộ nét vẽ xuống oy pixel
    def px(s, x, y, c):
        x, y = int(round(x)), int(round(y + s.oy))
        if 0 <= x < s.w and 0 <= y < s.h:
            s.g[y][x] = c
    def rect(s, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                s.px(x, y, c)
    def ell(s, cx, cy, rx, ry, c):
        for y in range(s.h):
            for x in range(s.w):
                if ((x - cx) / rx) ** 2 + ((y - s.oy - cy) / ry) ** 2 <= 1.0:
                    s.g[y][x] = c
    def poly(s, pts, c):
        for y in range(s.h):
            for x in range(s.w):
                px, py = x + 0.5, y + 0.5 - s.oy
                ins = False
                j = len(pts) - 1
                for i in range(len(pts)):
                    xi, yi = pts[i]; xj, yj = pts[j]
                    if (yi > py) != (yj > py) and px < (xj - xi) * (py - yi) / (yj - yi + 1e-9) + xi:
                        ins = not ins
                    j = i
                if ins:
                    s.g[y][x] = c
    def line(s, x0, y0, x1, y1, c):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) or 1
        for i in range(n + 1):
            s.px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c)
    def recolor(s, frm, to, box=None):
        for y in range(s.h):
            for x in range(s.w):
                if box and not (box[0] <= x <= box[2] and box[1] <= y <= box[3]):
                    continue
                if s.g[y][x] == frm:
                    s.g[y][x] = to
    def outline(s, c="k", diag=False):
        add = []
        for y in range(s.h):
            for x in range(s.w):
                if s.g[y][x] is not None:
                    continue
                nb = [(1, 0), (-1, 0), (0, 1), (0, -1)] + ([(1, 1), (-1, -1), (1, -1), (-1, 1)] if diag else [])
                for dx, dy in nb:
                    X, Y = x + dx, y + dy
                    if 0 <= X < s.w and 0 <= Y < s.h and s.g[Y][X] not in (None, c):
                        add.append((x, y)); break
        for x, y in add:
            s.g[y][x] = c
    def flip(s):
        s.g = [row[::-1] for row in s.g]
        return s
    def rows(s):
        return ["".join(ch or "." for ch in r).rstrip(".") for r in s.g]

S = {}

# ---------- cá nhỏ (quay trái) ----------
def fish(body, shade, fin, stripes=None, belly="w"):
    c = Cv(18, 11)
    c.poly([(13, 5.5), (17.5, 1), (17.5, 10)], fin)          # đuôi
    c.poly([(6, 2), (10, 0.5), (11, 2.5)], fin)             # vây lưng
    c.ell(7.5, 5.5, 6.6, 4.1, body)
    c.rect(2, 6, 12, 8, shade)
    c.ell(7.5, 5.5, 6.6, 4.1, None) if False else None
    for y in range(c.h):
        for x in range(c.w):
            if c.g[y][x] == shade and ((x - 7.5) / 6.6) ** 2 + ((y - 5.5) / 4.1) ** 2 > 1:
                c.g[y][x] = None
    if stripes:
        for sx in stripes:
            for y in range(c.h):
                for x in (sx, sx + 1):
                    if c.g[y][x] in (body, shade):
                        c.g[y][x] = stripes and "w"
    c.px(4, 4, "w"); c.px(3, 4, "k")                            # mắt
    c.px(1, 6, "k")                                             # miệng
    c.outline()
    for y in range(c.h):                                       # viền ngăn đuôi
        if c.g[y][13] in (fin,):
            pass
    return c

S["fishBlue"] = fish("b", "U", "c")
S["fishYellow"] = fish("y", "Y", "o")
S["fishPink"] = fish("p", "P", "V")
S["fishGreen"] = fish("g", "G", "y")
S["clownfish"] = fish("o", "O", "o", stripes=[5, 10])
S["tang"] = fish("U", "B", "y")

# ---------- cá nóc ----------
c = Cv(16, 15)
for a in range(0, 360, 45):
    r = math.radians(a)
    c.line(7.5 + math.cos(r) * 5, 7.5 + math.sin(r) * 5, 7.5 + math.cos(r) * 7.2, 7.5 + math.sin(r) * 7.2, "Y")
c.ell(7.5, 7.5, 5.6, 5.4, "y")
c.ell(7.5, 10, 4.5, 2.6, "e")
c.ell(7.5, 7.5, 5.6, 5.4, None) if False else None
c.px(4, 6, "w"); c.px(5, 6, "k"); c.px(4, 5, "w")
c.px(9, 6, "w"); c.px(10, 6, "k")
c.px(7, 9, "k"); c.px(8, 9, "k")
c.px(3, 8, "h"); c.px(12, 8, "h")
c.poly([(13, 7), (15.5, 4.5), (15.5, 10.5)], "o")
c.outline()
S["puffer"] = c

# ---------- cá heo ----------
c = Cv(38, 16)
c.poly([(2, 8), (7, 6), (14, 4), (24, 4), (31, 7), (34, 9), (30, 11), (20, 12), (10, 12), (5, 10)], "u")
c.poly([(15, 4.5), (19, 0.5), (21, 4.5)], "u")           # vây lưng
c.poly([(31, 8), (37, 4), (36, 8), (37.5, 13), (31, 10)], "u")  # đuôi
c.poly([(4, 9.5), (10, 11), (22, 11.5), (12, 12.5), (6, 11)], "l")
c.poly([(14, 11), (18, 15), (19, 11)], "U")              # vây ngực
c.px(8, 7, "w"); c.px(9, 7, "k")
c.line(2, 9, 5, 9.5, "U")
c.outline()
S["dolphin"] = c

# ---------- cá đuối ----------
c = Cv(36, 18)
c.poly([(18, 2), (24, 5), (34, 10), (24, 11), (19, 13), (17, 13), (12, 11), (2, 10), (12, 5)], "B")
c.poly([(16, 11), (20, 11), (18.5, 13)], "l")
c.poly([(14, 2.5), (16, 1), (17, 3)], "B"); c.poly([(19, 3), (20, 1), (22, 2.5)], "B")
c.line(18, 13, 18, 17.5, "B")
c.px(15, 5, "w"); c.px(21, 5, "w")
c.line(6, 9, 13, 8, "U"); c.line(30, 9, 23, 8, "U")
c.outline()
S["manta"] = c

# ---------- rùa ----------
c = Cv(30, 18)
c.poly([(3, 12), (8, 9), (10, 13), (5, 15)], "j")        # chân trước
c.poly([(19, 12), (25, 15), (22, 16), (17, 14)], "j")
c.poly([(4, 6), (8, 4), (9, 7), (4, 9)], "j")             # chân sau (trên)
c.ell(13, 9, 9, 6, "G")
for (x, y) in [(9, 7), (13, 6), (17, 7), (11, 10), (15, 10)]:
    c.ell(x, y, 1.6, 1.2, "g")
c.rect(5, 12, 21, 13, "a")
c.ell(25, 8, 3.6, 3, "j")
c.px(26, 7, "w"); c.px(27, 7, "k")
c.px(27, 9, "G")
c.outline()
S["turtle"] = c

# ---------- sứa ----------
def jelly(off):
    c = Cv(14, 20)
    c.ell(6.5, 5, 6, 5, "V")
    c.rect(0, 5, 13, 7, None)
    c.ell(6.5, 5, 6, 5, None) if False else None
    for y in range(c.h):
        for x in range(c.w):
            if y > 5:
                c.g[y][x] = None
    c.rect(1, 6, 12, 6, "v")
    c.px(3, 2, "w"); c.px(2, 3, "w"); c.px(4, 2, "w")
    for i, x in enumerate([2, 5, 8, 11]):
        for y in range(7, 18 - (i % 2) * 2):
            dx = 1 if ((y + off + i) // 2) % 2 else 0
            c.px(x + dx, y, "V")
    c.outline()
    return c
S["jelly"] = jelly(0)

# ---------- cá ngựa ----------
c = Cv(12, 20)
c.ell(5, 3.5, 2.8, 2.6, "y")
c.rect(7, 3, 10, 4, "y")                                   # mõm
c.poly([(3, 5), (7, 5), (8, 11), (6, 15), (4, 15), (3, 10)], "y")
c.poly([(4, 15), (6, 15), (7, 18), (5, 19), (3, 17), (4, 17)], "Y")
c.line(2, 7, 2, 12, "o")                                   # vây lưng
c.px(5, 3, "w"); c.px(6, 3, "k")
for y in range(6, 15, 2):
    c.px(5, y, "Y")
c.outline()
S["seahorse"] = c

# ---------- cua ----------
def crab(up):
    c = Cv(20, 14)
    c.ell(9.5, 8.5, 6.5, 3.6, "r")
    c.px(7, 4, "k"); c.px(12, 4, "k"); c.px(7, 3, "w"); c.px(12, 3, "w")
    c.px(7, 5, "r"); c.px(12, 5, "r")
    cy = 2 if up else 4
    c.ell(2.5, cy, 2, 1.8, "o"); c.ell(16.5, cy, 2, 1.8, "o")
    c.line(3, cy + 2, 5, 7, "r"); c.line(16, cy + 2, 14, 7, "r")
    for i, x in enumerate([5, 8, 11, 14]):
        c.line(x, 11, x + (-1 if i < 2 else 1), 13, "R")
    c.px(8, 9, "k"); c.px(11, 9, "k")
    c.outline()
    return c
S["crab"] = crab(True)
S["crab2"] = crab(False)

# ---------- sao biển ----------
c = Cv(15, 15)
pts = []
for i in range(10):
    a = math.radians(-90 + i * 36)
    r = 7 if i % 2 == 0 else 3
    pts.append((7.5 + math.cos(a) * r, 7.8 + math.sin(a) * r))
c.poly(pts, "o")
for (x, y) in [(7, 4), (5, 7), (9, 7), (7, 9), (4, 10), (10, 10)]:
    c.px(x, y, "y")
c.outline()
S["starfish"] = c

# ---------- rương báu ----------
c = Cv(20, 16)
c.rect(2, 7, 17, 14, "t")
c.poly([(2, 7), (3, 2), (17, 2), (18, 7)], "x")            # nắp mở
c.rect(3, 5, 16, 7, "y")
for x in range(4, 16, 2):
    c.px(x, 4, "Y"); c.px(x + 1, 5, "w")
c.rect(2, 9, 17, 9, "T"); c.rect(9, 8, 10, 11, "Y")
c.px(9, 10, "k")
c.outline()
S["chest"] = c

# ---------- san hô ----------
def coral(col, sh):
    c = Cv(16, 18)
    c.rect(7, 9, 8, 17, col)
    for (x0, y0, x1, y1) in [(7, 12, 3, 7), (3, 7, 3, 2), (8, 11, 12, 6), (12, 6, 12, 1), (7, 9, 7, 3), (12, 8, 14, 5), (3, 9, 1, 6)]:
        c.line(x0, y0, x1, y1, col); c.line(x0 + 1, y0, x1 + 1, y1, col)
    for (x, y) in [(3, 2), (12, 1), (7, 3), (14, 5), (1, 6)]:
        c.px(x, y, sh)
    c.outline()
    return c
S["coralPink"] = coral("p", "h")
S["coralPurple"] = coral("V", "w")
S["coralOrange"] = coral("o", "y")

# ---------- rong biển (2 khung) ----------
def weed(phase):
    c = Cv(9, 24)
    for y in range(2, 24):
        x = 4 + round(math.sin((y + phase) / 3.2) * 1.6)
        c.px(x, y, "g"); c.px(x + 1, y, "g")
        if y % 5 == 0:
            c.px(x + 2, y, "j")
    c.outline()
    return c
S["weed"] = weed(0)
S["weed2"] = weed(3)

# ---------- đá ----------
c = Cv(18, 9)
c.ell(8.5, 6, 8, 4.5, "D")
c.ell(6, 4.5, 3, 1.5, "d")
c.rect(0, 8, 17, 8, None)
c.outline()
S["rock"] = c

# ---------- bong bóng ----------
c = Cv(7, 7)
c.ell(3, 3, 2.9, 2.9, "C")
c.ell(3, 3, 1.8, 1.8, None)
c.px(2, 2, "w")
S["bubble"] = c

# ---------- hải âu (2 khung) ----------
def gull(up):
    c = Cv(15, 8)
    if up:
        c.line(1, 1, 5, 4, "w"); c.line(1, 2, 5, 5, "w"); c.line(13, 1, 9, 4, "w"); c.line(13, 2, 9, 5, "w")
    else:
        c.line(1, 5, 5, 4, "w"); c.line(1, 6, 5, 5, "w"); c.line(13, 5, 9, 4, "w"); c.line(13, 6, 9, 5, "w")
    c.rect(5, 4, 9, 5, "w"); c.px(10, 4, "y")
    c.outline()
    return c
S["gull"] = gull(True)
S["gull2"] = gull(False)

# ---------- mây ----------
c = Cv(34, 12)
for (x, y, rx, ry) in [(8, 7, 6, 4), (16, 5, 7, 5), (25, 6, 6, 4.5), (13, 9, 10, 2.5), (22, 9, 9, 2.5)]:
    c.ell(x, y, rx, ry, "w")
c.rect(3, 10, 31, 10, "C")
for y in range(c.h):
    for x in range(c.w):
        if c.g[y][x] == "C" and (y + 1 >= c.h or c.g[y][x] is None):
            pass
c.outline()
S["cloud"] = c

# ---------- mặt trời ----------
c = Cv(24, 24)
c.ell(11.5, 11.5, 6.5, 6.5, "y")
c.ell(10, 10, 2.5, 2.5, "w")
c.outline()
for a in range(0, 360, 45):
    r = math.radians(a)
    c.line(11.5 + math.cos(r) * 9, 11.5 + math.sin(r) * 9, 11.5 + math.cos(r) * 11, 11.5 + math.sin(r) * 11, "Y")
S["sun"] = c

# ---------- đảo hải đăng ----------
c = Cv(44, 40)
c.poly([(0, 39), (4, 26), (12, 22), (24, 24), (34, 30), (43, 39)], "D")
c.poly([(2, 28), (6, 24), (14, 21), (24, 23), (32, 29), (20, 27), (8, 28)], "G")
c.poly([(16, 22), (17, 8), (23, 8), (24, 22)], "w")
c.rect(16, 12, 24, 14, "r"); c.rect(16, 17, 24, 19, "r")
c.rect(16, 5, 24, 8, "n"); c.rect(18, 6, 22, 7, "y")
c.poly([(15, 5), (20, 0.5), (25, 5)], "r")
c.rect(4, 18, 12, 23, "w"); c.poly([(3, 18), (8, 14), (13, 18)], "r"); c.rect(6, 20, 7, 21, "b")
c.outline()
S["lighthouse"] = c

# ---------- ngư dân + thuyền (cảnh câu chính, quay phải) ----------
def fisherman_boat():
    c = Cv(64, 44)
    c.oy = 4
    # thuyền
    c.poly([(2, 26), (62, 26), (58, 36), (52, 39), (12, 39), (6, 36)], "q")
    for y in (29, 32, 35):
        c.line(5, y, 59, y, "x")
    c.rect(1, 24, 63, 26, "t")                             # mạn
    c.rect(8, 21, 13, 24, "x"); c.rect(50, 21, 55, 24, "x")   # cọc mũi/lái
    # phao cứu sinh trên mạn
    c.ell(44, 31.5, 4.4, 4.4, "w"); c.ell(44, 31.5, 2.1, 2.1, None)
    for (x, y) in [(41, 28), (47, 28), (41, 35), (47, 35), (40, 29), (48, 29), (40, 34), (48, 34)]:
        c.px(x, y, "r")
    c.recolor(None, "q", (42, 29, 46, 34)) if False else None
    # thùng cá
    c.rect(34, 18, 40, 24, "d"); c.rect(34, 18, 40, 18, "l")
    c.poly([(35, 17), (37, 13), (38, 17)], "u"); c.poly([(38, 17), (40, 14), (41, 17)], "U")
    # cột đèn lồng
    c.rect(55, 5, 56, 23, "t"); c.rect(55, 5, 60, 6, "t")
    c.rect(58, 7, 62, 13, "n"); c.rect(59, 8, 61, 12, "y"); c.rect(58, 14, 62, 14, "n")
    # ngư dân (ngồi, quay phải)
    c.rect(20, 18, 31, 23, "n")                            # quần
    c.rect(29, 21, 34, 23, "n"); c.rect(33, 22, 35, 24, "T")  # chân + giày
    c.poly([(18, 18), (19, 10), (28, 9), (30, 18)], "w")    # áo trắng
    c.poly([(18, 18), (19, 10), (22, 9), (23, 18)], "t")    # gile nâu
    c.poly([(25, 9), (28, 9), (29.5, 18), (26, 18)], "t")
    c.rect(27, 11, 33, 13, "w"); c.rect(33, 10, 35, 13, "s")  # tay đưa ra cầm cần
    # đầu
    c.ell(25, 4.5, 5.6, 5.4, "s")
    c.rect(19, 1, 21, 7, "d"); c.rect(20, 0, 23, 1, "d")     # tóc bạc
    c.px(24, 3, "k"); c.px(25, 2, "k"); c.px(26, 3, "k")     # mắt cười ^ ^
    c.px(28, 3, "k"); c.px(29, 2, "k"); c.px(30, 3, "k") if False else c.px(29, 3, "k")
    c.px(23, 5, "h"); c.px(29, 5, "h")                      # má hồng
    c.rect(25, 5, 28, 6, "R"); c.rect(26, 6, 27, 6, "p")    # miệng cười há
    c.rect(22, 7, 29, 9, "w"); c.rect(25, 5, 28, 6, "R")    # râu bạc
    c.px(30, 4, "s")                                        # mũi
    # nón rơm
    c.rect(15, -1, 35, 0, "M"); c.rect(19, -4, 31, -1, "M")
    c.rect(19, -2, 31, -2, "t")                             # dải nón
    c.rect(21, -4, 23, -4, "m")
    c.outline()
    return c
S["fisherBoat"] = fisherman_boat()

# ---------- ngư dân khóc (bán thân, cho trạng thái rỗng) ----------
def fisher_cry():
    c = Cv(28, 26)
    c.poly([(4, 25), (6, 17), (22, 17), (24, 25)], "w")
    c.poly([(4, 25), (6, 17), (10, 17), (11, 25)], "t"); c.poly([(17, 25), (18, 17), (22, 17), (24, 25)], "t")
    c.ell(14, 11, 7, 6.6, "s")
    c.rect(7, 9, 8, 15, "d"); c.rect(20, 9, 21, 15, "d")
    c.px(10, 10, "k"); c.px(11, 11, "k"); c.px(17, 10, "k"); c.px(16, 11, "k")   # mắt nhắm buồn
    for y in range(12, 18):
        c.px(10, y, "c"); c.px(17, y, "c")                 # nước mắt
    c.rect(12, 14, 15, 14, "R"); c.px(11, 15, "R"); c.px(16, 15, "R")             # miệng mếu
    c.rect(10, 16, 18, 17, "w")
    c.rect(2, 5, 26, 6, "M"); c.rect(7, 1, 21, 5, "M"); c.rect(7, 4, 21, 4, "t")
    c.outline()
    return c
S["fisherCry"] = fisher_cry()

# ---------- cá chép ôm bảng gỗ (nền thẻ kết quả câu cá) ----------
def koi():
    c = Cv(64, 44)
    c.poly([(50, 14), (63, 3), (61, 16), (63, 30), (50, 22)], "o")      # đuôi
    c.ell(30, 18, 24, 13, "o")                                          # thân
    c.poly([(22, 6), (30, 0.5), (40, 3), (34, 7)], "o")                 # vây lưng
    c.poly([(20, 28), (16, 40), (26, 31)], "o"); c.poly([(38, 29), (44, 40), (44, 28)], "o")   # vây bụng
    for (x, y, rx, ry) in [(34, 9, 4, 2.4), (45, 13, 3, 2.2), (22, 26, 4, 2)]:
        c.ell(x, y, rx, ry, "w")
    c.ell(8.5, 15, 3.2, 3.2, "w"); c.ell(9.2, 15, 1.7, 1.9, "k"); c.px(8, 14, "w")   # mắt
    c.ell(7, 22, 2.6, 2.6, "R"); c.ell(7.2, 22.6, 1.4, 1.4, "h")                    # miệng há
    for x in range(14, 50, 5):
        c.px(x, 31 - (x % 3), "O")
    c.outline()
    return c
S["koi"] = koi()

# ---------- icon theo chủ đề (12x12) ----------
def shell_icon():
    c = Cv(14, 13)
    c.poly([(7, 1), (13, 7), (11, 10), (3, 10), (1, 7)], "p")
    for x in (3, 5, 7, 9, 11):
        c.line(7, 2, x, 9, "h")
    c.rect(5, 10, 9, 11, "P")
    c.outline()
    return c
S["iShell"] = shell_icon()

def coral_icon():
    c = coral("p", "h")
    return c
S["iCoral"] = coral_icon()

def sailboat():
    c = Cv(16, 15)
    c.poly([(8, 1), (8, 10), (2, 10)], "w")
    c.poly([(9, 3), (9, 10), (14, 10)], "y")
    c.rect(8, 1, 8, 11, "t")
    c.poly([(1, 11), (15, 11), (13, 14), (3, 14)], "o")
    c.outline()
    return c
S["iSail"] = sailboat()

def rod_icon():
    c = Cv(16, 16)
    c.line(1, 14, 12, 2, "t"); c.line(2, 14, 13, 2, "x")
    c.line(13, 2, 13, 9, "w")
    c.poly([(9, 10), (13, 9), (15, 11), (13, 13), (9, 12)], "b")
    c.px(14, 11, "k")
    c.outline()
    return c
S["iRod"] = rod_icon()

def palette_icon():
    c = Cv(15, 14)
    c.ell(7, 7, 6.5, 6, "M")
    c.ell(10, 10, 1.6, 1.6, None)
    for (x, y, col) in [(4, 4, "r"), (7, 3, "y"), (10, 4, "b"), (4, 8, "g")]:
        c.rect(x, y, x + 1, y + 1, col)
    c.outline()
    return c
S["iPalette"] = palette_icon()

def magnet_icon():
    c = Cv(14, 14)
    c.rect(2, 2, 4, 9, "r"); c.rect(9, 2, 11, 9, "b")
    c.poly([(2, 9), (11.9, 9), (11.9, 10), (9, 12.9), (4.9, 12.9), (2, 10)], "r")
    c.rect(2, 2, 4, 3, "l"); c.rect(9, 2, 11, 3, "l")
    c.rect(5, 9, 8, 12, None) if False else None
    c.rect(5, 6, 8, 10, None)
    c.outline()
    return c
S["iMagnet"] = magnet_icon()

S["iStar"] = S["starfish"]

# ---------- xuất ----------
def main():
    out = {k: v.rows() for k, v in S.items()}
    lines = ["/* TỰ SINH bởi scripts/pixel_art.py — sửa trong script rồi chạy lại. */",
             "export const PAL: Record<string, string> = " + json.dumps(PAL) + ";",
             "export const SPRITES = {"]
    for k, rows in out.items():
        lines.append(f"  {k}: {json.dumps(rows)},")
    lines.append("} as const;")
    lines.append("export type SpriteName = keyof typeof SPRITES;")
    open("components/pixel/sprites.ts", "w").write("\n".join(lines) + "\n")
    if len(sys.argv) > 1:
        from PIL import Image, ImageDraw
        sc = 6; pad = 8; x = pad; y = pad; rowh = 0; W = 1400
        items = list(S.items())
        im = Image.new("RGB", (W, 900), "#e9eef3"); dr = ImageDraw.Draw(im)
        for k, cv in items:
            w, h = cv.w * sc, cv.h * sc
            if x + w > W - pad:
                x = pad; y += rowh + 22; rowh = 0
            for yy, row in enumerate(cv.g):
                for xx, ch in enumerate(row):
                    if ch:
                        dr.rectangle([x + xx * sc, y + yy * sc, x + xx * sc + sc - 1, y + yy * sc + sc - 1], fill=PAL[ch])
            dr.text((x, y + h + 2), k, fill="black")
            x += w + pad; rowh = max(rowh, h)
        im.crop((0, 0, W, y + rowh + 24)).save(sys.argv[1])
main()
