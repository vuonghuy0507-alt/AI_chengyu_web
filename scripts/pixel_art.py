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
    "H": "#FFE89A", "F": "#FFF6C8", "W": "#EEF2F6",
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
S["carpGold"] = fish("Y", "O", "r")          # cá chép vàng may mắn (huyền thoại)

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

# ================= SINH VẬT MỚI (game Câu cá lấy may) — đều quay TRÁI =================
# ---------- cá mòi (bơi theo đàn) ----------
c = Cv(10, 5)
c.poly([(0.5, 2.5), (3, 0.6), (7, 1), (7, 4), (3, 4.4)], "l")
c.rect(2, 1, 6, 1, "u")
c.poly([(7, 2.5), (9.5, 0.5), (9.5, 4.5)], "d")
c.px(1, 2, "k")
c.outline()
S["sardine"] = c

# ---------- cá ngừ vây xanh ----------
c = Cv(32, 15)
c.poly([(1, 8), (5, 4), (12, 2.4), (21, 3), (26, 6), (27, 8), (26, 10), (21, 12.6), (12, 13), (5, 11.6)], "l")
c.poly([(1, 8), (5, 4), (12, 2.4), (21, 3), (26, 6), (27, 7.5), (14, 7), (4, 7.5)], "B")
c.rect(6, 7, 24, 7, "U")
c.poly([(26, 7.5), (31.5, 1.5), (30, 7.5), (31.5, 13.5)], "B")            # đuôi lưỡi liềm
c.poly([(13, 2.6), (16, 0.2), (18, 2.8)], "B")                           # vây lưng
c.poly([(12, 9), (16, 12.5), (16.5, 9)], "d")                            # vây ngực
for x in (19, 21, 23):
    c.px(x, 2, "y"); c.px(x, 13, "y")                                    # vây nhỏ vàng
c.px(4, 6, "w"); c.px(5, 6, "k")
c.line(1, 9, 3, 9, "D")
c.outline()
S["tuna"] = c

# ---------- cá kiếm ----------
c = Cv(46, 16)
c.poly([(12, 9), (16, 6), (24, 5), (34, 6.5), (38, 9), (34, 11.5), (24, 12.4), (16, 11.6)], "U")
c.poly([(16, 9.5), (24, 10), (34, 10), (30, 11.6), (22, 12.2), (16, 11.4)], "l")
c.line(0, 8.4, 13, 8.6, "d"); c.line(1, 9, 13, 9, "D")                    # mỏ kiếm
c.poly([(18, 6), (21, 0.4), (27, 1.5), (31, 6)], "B")                    # vây buồm
for x in range(20, 29, 3):
    c.line(x, 2, x + 1, 6, "U")
c.poly([(37, 9), (45.5, 2.5), (42, 9), (45.5, 15.5)], "B")
c.px(14, 8, "w"); c.px(15, 8, "k")
c.outline()
S["swordfish"] = c

# ---------- cá sư tử (vây gai sọc) ----------
c = Cv(22, 18)
for i, a in enumerate(range(-150, -30, 18)):
    r = math.radians(a)
    c.line(11 + math.cos(r) * 3, 8 + math.sin(r) * 3, 11 + math.cos(r) * 8.5, 8 + math.sin(r) * 7.5, "w" if i % 2 else "r")
for i, a in enumerate(range(40, 150, 22)):
    r = math.radians(a)
    c.line(12 + math.cos(r) * 3, 10 + math.sin(r) * 3, 12 + math.cos(r) * 8, 10 + math.sin(r) * 7, "w" if i % 2 else "r")
c.ell(10, 9.5, 7, 4.2, "w")
for x in (6, 9, 12, 15):
    for y in range(5, 14):
        if c.g[y][x] == "w":
            c.g[y][x] = "r"; c.g[y][x + 1] = "R" if c.g[y][x + 1] == "w" else c.g[y][x + 1]
c.poly([(16, 9.5), (21.5, 6), (21.5, 13)], "h")
c.px(4, 8, "w"); c.px(4, 8, "k"); c.px(5, 8, "y")
c.outline()
S["lionfish"] = c

# ---------- cá lồng đèn (cá vây chân, sống sâu, đèn phát sáng) ----------
c = Cv(24, 18)
c.ell(12, 11, 9.5, 6.2, "D")
c.ell(12, 13, 8, 3.4, "n")
c.poly([(2.5, 10), (6, 8.5), (6, 14.5), (3, 13)], "n")                   # miệng rộng
for x in (3, 5):
    c.px(x, 10, "w"); c.px(x + 1, 13, "w")                               # răng
c.poly([(20, 11), (23.5, 7), (23.5, 15)], "D")
c.px(8, 8, "y"); c.px(8, 8, "y"); c.px(9, 8, "k")
c.line(10, 5, 8, 1, "d"); c.line(8, 1, 5, 1.5, "d")                     # cần đèn
c.ell(4, 2.5, 1.6, 1.6, "F")
c.outline()
c.px(4, 2, "y")
S["angler"] = c

# ---------- cá mập ----------
c = Cv(58, 22)
c.poly([(1, 12), (6, 8), (16, 5.5), (30, 5), (42, 7), (49, 10), (50, 12), (46, 14.5), (34, 16), (20, 16.2), (8, 15)], "d")
c.poly([(2, 12.5), (8, 14.6), (20, 15.8), (34, 15.6), (44, 14), (30, 13), (14, 13.2)], "l")   # bụng trắng
c.poly([(24, 5.4), (29, 0.2), (32, 0.5), (33, 5.2)], "D")                # vây lưng
c.poly([(48, 11), (57.5, 2), (55, 11), (57.5, 20)], "D")                 # đuôi
c.poly([(18, 14), (25, 21), (27, 15)], "D")                              # vây ngực
c.line(13, 9, 13, 12, "D"); c.line(15, 9, 15, 12, "D"); c.line(17, 9, 17, 12, "D")   # mang
c.px(8, 9, "k"); c.px(8, 8, "w")
c.line(3, 13, 8, 13.5, "k")
for x in (4, 6):
    c.px(x, 14, "w")
c.outline()
S["shark"] = c

# ---------- bạch tuộc (2 khung) ----------
def octo(f):
    c = Cv(22, 18)
    c.ell(11, 6, 6.5, 5.6, "p")
    c.ell(9, 4, 2, 1.5, "h")
    for i, x in enumerate((5, 8, 11, 14, 17)):
        for y in range(10, 17):
            dx = round(math.sin((y + f * 2 + i) * 0.9) * 1.2)
            c.px(x + dx, y, "p"); c.px(x + dx + 1, y, "P" if y > 14 else "p")
    c.px(8, 6, "w"); c.px(9, 6, "k"); c.px(13, 6, "w"); c.px(14, 6, "k")
    c.outline()
    return c
S["octo"] = octo(0)
S["octo2"] = octo(1)
S["jelly2"] = jelly(1)

# ---------- cá voi (bóng xa dưới nước / phun nước) ----------
c = Cv(96, 32)
c.poly([(1, 16), (8, 8), (24, 4), (48, 4), (66, 8), (76, 13), (82, 16), (76, 19), (60, 23), (36, 25), (14, 24), (5, 21)], "U")
c.poly([(3, 18), (12, 22), (36, 24), (60, 22), (40, 20), (16, 19.5)], "u")
for x in range(8, 40, 3):
    c.line(x, 20, x + 1, 23, "B")                                        # rãnh họng
c.poly([(80, 16), (95.5, 6), (91, 16), (95.5, 27)], "U")                  # đuôi
c.poly([(30, 22), (40, 31), (44, 22)], "B")                              # vây ngực
c.px(14, 13, "w"); c.px(15, 13, "k")
c.outline()
S["whale"] = c

# ---------- tàu buồm xa ----------
c = Cv(30, 26)
c.poly([(1, 19), (29, 19), (25, 25), (5, 25)], "t")
c.rect(2, 19, 28, 20, "x")
c.rect(14, 2, 15, 19, "T")
c.poly([(16, 3), (27, 17), (16, 17)], "e")
c.poly([(13, 5), (13, 17), (4, 17)], "e")
c.rect(16, 1, 20, 3, "r")
c.outline()
S["ship"] = c

# ---------- xác tàu đắm dưới đáy ----------
c = Cv(70, 30)
c.poly([(2, 14), (60, 10), (68, 16), (62, 29), (8, 29)], "T")
c.poly([(5, 16), (60, 12), (65, 17), (60, 22), (8, 24)], "t")
for x in range(10, 60, 8):
    c.line(x, 13, x - 1, 28, "T")
c.rect(30, 0, 32, 12, "T"); c.line(32, 2, 44, 8, "T")                   # cột buồm gãy
c.ell(20, 20, 2.4, 2.4, "n"); c.ell(36, 19, 2.4, 2.4, "n"); c.ell(50, 18, 2.4, 2.4, "n")  # ô cửa
for (x, y) in [(12, 26), (40, 27), (55, 25), (25, 15)]:
    c.px(x, y, "G"); c.px(x + 1, y, "g")                                # rêu
c.outline()
S["wreck"] = c

# ---------- hải quỳ (2 khung) ----------
def anem(f):
    c = Cv(14, 12)
    c.rect(4, 8, 9, 11, "P")
    for i, x in enumerate((2, 4, 6, 8, 10, 12)):
        dx = round(math.sin(i + f * 1.6))
        c.line(x, 8, x + dx, 2 + (i % 2), "p")
        c.px(x + dx, 2 + (i % 2), "h")
    c.outline()
    return c
S["anemone"] = anem(0)
S["anemone2"] = anem(1)

# ---------- trăng ----------
c = Cv(16, 16)
c.ell(7.5, 7.5, 7, 7, "e")
c.ell(10.5, 6, 6, 6.4, None)
c.ell(7.5, 7.5, 7, 7, None) if False else None
c.px(4, 6, "A"); c.px(5, 10, "A"); c.px(3, 9, "A")
c.outline()
S["moon"] = c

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
    c = Cv(96, 66)
    # ===== lưới đánh cá vắt ở đuôi thuyền + hải âu đậu =====
    c.poly([(9, 34), (24, 34), (22, 44), (11, 44)], "A")
    for y in range(35, 44):
        for x in range(10, 24):
            if c.g[y][x] == "A" and (x + y) % 3 == 0:
                c.g[y][x] = "a"
            elif c.g[y][x] == "A" and (x - y) % 3 == 0:
                c.g[y][x] = "M"
    c.rect(10, 33, 23, 34, "x")                                                  # gậy treo lưới
    c.px(14, 45, "a"); c.px(18, 46, "a"); c.px(21, 45, "a")                     # mép lưới rủ
    c.ell(4.5, 30.5, 2.8, 1.9, "w"); c.ell(3, 28.5, 1.6, 1.5, "w")              # hải âu
    c.rect(5, 30, 7, 30, "l"); c.px(2, 28, "k"); c.px(1, 29, "y"); c.px(0, 29, "y")
    c.px(4, 33, "y"); c.px(6, 33, "y")
    # ===== cột đèn lồng (mũi, phải) =====
    c.rect(81, 12, 82, 44, "t"); c.rect(81, 12, 81, 44, "x")
    c.rect(81, 12, 90, 13, "t")                                             # tay đỡ
    c.rect(88, 14, 88, 15, "n")                                             # móc
    c.rect(85, 16, 91, 17, "n")                                             # nắp đèn
    c.rect(86, 15, 90, 15, "n")
    c.rect(85, 18, 91, 26, "n")                                             # khung
    c.rect(86, 19, 90, 25, "y"); c.rect(87, 20, 89, 23, "F")                # kính đèn sáng
    c.rect(86, 25, 90, 25, "Y")
    c.rect(85, 27, 91, 28, "n")
    # ===== ngư dân (sau mạn thuyền) =====
    # thân: áo kem + gile nâu
    c.poly([(30, 46), (31, 35), (35, 31), (47, 31), (51, 35), (52, 46)], "e")
    c.poly([(30, 46), (31, 35), (35, 31), (38, 31), (39, 46)], "t")          # vạt gile trái
    c.poly([(45, 31), (47, 31), (51, 35), (52, 46), (46, 46)], "t")          # vạt gile phải
    c.line(31, 36, 31, 46, "T"); c.line(51, 36, 51, 46, "T")
    c.px(42, 37, "T"); c.px(42, 40, "T")                                    # cúc áo
    # tay phải đưa ra trước cầm cần
    c.poly([(46, 33), (53, 35), (58, 37), (57, 41), (51, 40), (45, 38)], "e")
    c.ell(58.5, 38.5, 3, 2.6, "s"); c.px(58, 37, "S"); c.px(59, 40, "S")
    # tay trái vòng lên giữ cần
    c.poly([(36, 35), (42, 39), (50, 39), (50, 42), (41, 42), (35, 39)], "e")
    c.ell(51.5, 40.5, 2.6, 2.3, "s"); c.px(52, 42, "S")
    # tóc bạc phía sau + đầu
    c.ell(41, 19, 9.2, 6, "l")
    c.ell(41, 21, 8.6, 8.4, "s")
    c.rect(32, 16, 34, 24, "l"); c.rect(48, 16, 50, 23, "l")              # tóc mai bạc
    c.px(33, 25, "l"); c.px(49, 24, "l")
    c.ell(33.5, 21.5, 1.4, 2, "s"); c.px(33, 21, "S")                       # tai
    # râu bạc rậm
    c.poly([(34, 23), (37, 26), (45, 26), (48, 23), (49, 27), (46, 32), (41, 34), (36, 32), (33, 27)], "w")
    c.poly([(36, 31), (41, 33.5), (46, 31), (44, 33), (41, 34), (38, 33)], "W")
    c.rect(37, 23, 45, 24, "w")                                             # ria mép
    c.px(37, 24, "W"); c.px(45, 24, "W")
    # miệng cười há
    c.poly([(38.5, 25), (44.5, 25), (43.5, 28.6), (39.5, 28.6)], "R")
    c.rect(40, 27, 43, 28, "p")
    c.rect(39, 25, 44, 25, "w")                                             # răng
    # mắt cười ^ ^ + lông mày + má hồng + mũi
    for ex in (37, 45):
        c.px(ex - 1, 20, "k"); c.px(ex, 19, "k"); c.px(ex + 1, 20, "k")
        c.rect(ex - 1, 17, ex + 1, 17, "W")
    c.rect(34, 21, 35, 22, "h"); c.rect(47, 21, 48, 22, "h")
    c.rect(40, 20, 42, 22, "S"); c.px(41, 20, "s")
    # ===== nón rơm =====
    c.ell(41, 12.5, 17.5, 3.6, "y")                                         # vành nón
    c.ell(41, 13.4, 17.5, 2.6, "Y")
    c.ell(41, 12.0, 17.0, 2.4, "y")
    c.rect(26, 12, 26, 12, "H"); c.rect(29, 11, 33, 11, "H")
    c.poly([(31, 11), (32, 4), (35, 1), (47, 1), (50, 4), (51, 11)], "y")  # chóp nón
    c.poly([(45, 1), (47, 1), (50, 4), (51, 11), (48, 11)], "Y")
    c.rect(34, 2, 38, 3, "H")                                               # ánh sáng
    c.rect(31, 8, 51, 10, "r"); c.rect(31, 10, 51, 10, "R")                 # dải nón đỏ
    for x in range(34, 50, 4):                                              # vân rơm
        c.px(x, 5, "Y"); c.px(x + 2, 6, "Y")
    # ===== thùng gỗ đựng cá =====
    c.poly([(63, 33), (76, 33), (75, 44), (64, 44)], "x")
    c.rect(63, 33, 76, 34, "q")
    c.rect(64, 37, 75, 37, "T"); c.rect(64, 41, 75, 41, "T")
    for x in (67, 71):
        c.line(x, 35, x, 44, "t")
    # cá thò đầu khỏi thùng (đầu chúc xuống, đuôi vểnh lên)
    c.poly([(65, 34), (66, 28), (68, 26), (70, 28), (70, 34)], "u")
    c.poly([(66, 28), (64, 24), (68, 26), (72, 24), (70, 28)], "U")        # đuôi xòe
    c.rect(66, 31, 69, 33, "l")
    c.poly([(70, 34), (71, 29), (73, 27), (75, 29), (75, 34)], "l")
    c.poly([(71, 29), (70, 25.5), (73, 27), (76, 25.5), (75, 29)], "u")
    c.px(73, 32, "U"); c.px(68, 32, "U")
    # ===== thân thuyền =====
    c.poly([(3, 44), (93, 44), (89, 52), (82, 59), (15, 59), (8, 52)], "q")
    for y, col in ((47, "x"), (50, "x"), (53, "x"), (56, "x")):
        c.line(5, y, 91, y, col)
    for y in range(55, 60):                                                 # bóng đáy
        for x in range(96):
            if c.g[y][x] in ("q", "x"):
                c.g[y][x] = "t" if y < 58 else "T"
    for x0 in (24, 48, 72):                                                 # đinh ván
        c.px(x0, 48, "T"); c.px(x0 + 10, 51, "T"); c.px(x0 + 4, 54, "T")
    c.rect(2, 41, 94, 43, "t"); c.rect(2, 41, 94, 41, "x")                  # mạn thuyền
    c.poly([(1, 34), (6, 34), (9, 44), (3, 44)], "t"); c.rect(1, 33, 6, 34, "x")    # đuôi vểnh
    c.poly([(89, 33), (95, 32), (94, 44), (88, 44)], "t"); c.rect(89, 31, 95, 32, "x")  # mũi vểnh
    # cuộn dây thừng treo mạn
    c.rect(19, 44, 20, 45, "T")
    for (cx, cy, r) in ((19.5, 50.5, 5.4), (19.5, 50.5, 3.4)):
        for y in range(c.h):
            for x in range(c.w):
                d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
                if r - 1.6 <= d <= r:
                    c.g[y][x] = "M" if (x + 2 * y) % 4 else "m"
                elif r < d <= r + 0.6:
                    c.g[y][x] = "T"
    # phao cứu sinh cam - trắng (vòng tròn, có lỗ ở giữa)
    import math as _m
    for y in range(c.h):
        for x in range(c.w):
            d = ((x - 44) ** 2 + (y - 50.5) ** 2) ** 0.5
            if 2.6 <= d <= 6.4:
                ang = (_m.degrees(_m.atan2(y - 50.5, x - 44)) + 360) % 360
                c.g[y][x] = "w" if any(abs(ang - a) < 16 or abs(ang - a) > 344 for a in (45, 135, 225, 315)) else "o"
            elif 6.4 < d <= 6.9 and y > 50.5:
                c.g[y][x] = "O"
    c.rect(43, 43, 45, 44, "a")                                             # dây buộc phao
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
