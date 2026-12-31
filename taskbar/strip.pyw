"""Room Alone: the lyrics bar on the Windows taskbar.

The album and three lines of the lyrics on a pane of glass on the taskbar. The extension inside Spotify
tells it what is playing and gets the button presses back. Rest the mouse on it for the song's name and
the buttons. It stays where it is; Settings, Extras, "Place on the taskbar" in Spotify lets it be moved.
It shows whenever the taskbar can be seen, and hides when it is switched off or Spotify closes.

Needs only Python, nothing to install. It listens on this computer alone and answers only Spotify.
Start: pythonw strip.pyw        Check: python strip.pyw --check
"""
import bisect
import base64
import ctypes
import json
import math
import os
import queue
import select
import socket
import sys
import threading
import time
import traceback
import winreg
from ctypes import wintypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 7895
ORIGIN = "https://xpui.app.spotify.com"
ERRORS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "strip-errors.txt")
PLACE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "strip-place.json")
QUIET = 8                                     # seconds without a word from Spotify: it is closed


def note(*_):
    """Without a console an error would vanish; the last one is kept in a file."""
    with open(ERRORS, "w", encoding="utf-8") as f:
        f.write(time.strftime("%Y-%m-%d %H:%M:%S\n") + traceback.format_exc())


class Song:
    """What Spotify said last. Written by the web threads, read by the window."""
    def __init__(self):
        self.now, self.heard, self.key, self.cover, self.lines, self.starts = {}, 0.0, None, "", [], []
        self.side = 40
        self.waiting = 0                      # requests of Spotify's that are open, waiting for a press
        self.presses = queue.Queue()

    def tell(self, now):
        self.now, self.heard = now, time.monotonic()
        return {"need": now.get("key") != self.key, "side": self.side}

    def heard_from(self):
        """Still there, though it said nothing new: the song's place must not jump."""
        at = self.at()
        self.heard, self.now = time.monotonic(), {**self.now, "at": at} if self.now else {}

    def song(self, song):
        lines = [(float(x["at"]), str(x["text"])[:300]) for x in song.get("lines", []) if x.get("at") is not None][:2000]
        self.lines, self.starts, self.cover, self.key = lines, [x[0] for x in lines], str(song.get("cover", "")), song.get("key")

    def alive(self):
        # Windows slows a minimised, paused Spotify down to a word a minute, but its open request stays
        return bool(self.now) and (self.waiting > 0 or time.monotonic() - self.heard < QUIET)

    def at(self):
        passed = (time.monotonic() - self.heard) * 1000 if self.now.get("playing") else 0
        return float(self.now.get("at") or 0) + passed

    def timed(self):
        return bool(self.lines) and self.key == self.now.get("key")

    def index(self):
        """The line being sung; -1 before the first."""
        return bisect.bisect_right(self.starts, self.at() + 180) - 1

    def line(self, n):
        return (self.lines[n][1] or "♪") if 0 <= n < len(self.lines) else "♪" if n == -1 else ""


class Web(BaseHTTPRequestHandler):
    song = None

    def answer(self, code, body=None):
        data = json.dumps(body or {}).encode()
        self.send_response(code)
        self.send_header("Access-Control-Allow-Origin", ORIGIN)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def ours(self):
        if self.headers.get("Origin") == ORIGIN and self.headers.get("Host") == f"127.0.0.1:{PORT}":
            return True
        self.answer(403)
        return False

    def do_GET(self):
        """Waits for a press, so that a button answers at once."""
        if not self.ours():
            return
        what, self.song.waiting = "", self.song.waiting + 1
        try:
            for _ in range(20):
                try:
                    what = self.song.presses.get(timeout=1)
                    break
                except queue.Empty:
                    if select.select([self.connection], [], [], 0)[0] and not self.connection.recv(1, socket.MSG_PEEK):
                        return                                       # Spotify is gone
        except OSError:
            return
        finally:
            self.song.waiting -= 1
            self.song.heard_from()
        self.answer(200, {"do": what})

    def do_POST(self):
        if not self.ours():
            return
        try:
            size = int(self.headers.get("Content-Length") or 0)
            if size > 3_000_000:
                return self.answer(413)
            body = json.loads(self.rfile.read(size) or b"{}")
            if self.path == "/now":
                return self.answer(200, self.song.tell(body))
            if self.path == "/song":
                self.song.song(body)
            elif self.path == "/home":
                self.song.reset()
            elif self.path == "/ghost":
                self.song.ghost(bool(body.get("on")), [float(v) for v in body.get("hole", (0, 0, 1, 1))])
            elif self.path == "/off":
                self.song.now = {}
            self.answer(200)
        except (ValueError, KeyError, TypeError, AttributeError):
            self.answer(400)

    def log_message(self, *_):
        pass


class Server(ThreadingHTTPServer):
    allow_reuse_address = False               # on Windows "reuse" would let a second strip share the port
    daemon_threads = True

    def handle_error(self, *_):               # Spotify was closed while a request was open
        pass


def colour(value, spare):
    value = str(value or "")
    return int(value[1:], 16) if len(value) == 7 and value[0] == "#" and all(c in "0123456789abcdefABCDEF" for c in value[1:]) else spare


class Glass:
    """A picture with real transparency, drawn with GDI+, which every Windows has. Lengths are in pixels."""
    F = ctypes.c_float

    def __init__(self, w, h):
        self.w, self.h, self.g = w, h, ctypes.windll.gdiplus
        token = ctypes.c_size_t()
        self.g.GdiplusStartup(ctypes.byref(token), (ctypes.c_uint32 * 6)(1), None)
        user, gdi = ctypes.windll.user32, ctypes.windll.gdi32
        gdi.CreateCompatibleDC.restype = gdi.CreateDIBSection.restype = gdi.SelectObject.restype = ctypes.c_void_p
        gdi.CreateCompatibleDC.argtypes = [ctypes.c_void_p]
        gdi.SelectObject.argtypes = [ctypes.c_void_p] * 2
        gdi.CreateDIBSection.argtypes = [ctypes.c_void_p, ctypes.c_void_p, wintypes.UINT, ctypes.c_void_p, ctypes.c_void_p, wintypes.DWORD]
        user.UpdateLayeredWindow.argtypes = [wintypes.HWND] + [ctypes.c_void_p] * 5 + [wintypes.DWORD, ctypes.c_void_p, wintypes.DWORD]
        head = (ctypes.c_int32 * 10)(40, w, -h, 1 | 32 << 16)
        bits = ctypes.c_void_p()
        self.dc = gdi.CreateCompatibleDC(None)
        gdi.SelectObject(self.dc, gdi.CreateDIBSection(self.dc, head, 0, ctypes.byref(bits), None, 0))
        self.bitmap = self.new("CreateBitmapFromScan0", w, h, w * 4, 0xE200B, bits)
        self.to = self.new("GetImageGraphicsContext", self.bitmap)
        self.do("SetSmoothingMode", self.to, 4)
        self.do("SetInterpolationMode", self.to, 7)
        self.do("SetPixelOffsetMode", self.to, 4)
        self.format = self.new("StringFormatGetGenericTypographic")
        self.do("SetStringFormatFlags", self.format, 0x1000 | 0x4000)           # one row, never clipped
        self.families, self.words = {}, {}

    def do(self, name, *args):
        status = getattr(self.g, "Gdip" + name)(*[self.F(a) if isinstance(a, float) else a for a in args])
        if status:
            raise OSError(f"GDI+ {name}: {status}")

    def new(self, name, *args):
        made = ctypes.c_void_p()
        self.do(name, *args, ctypes.byref(made))
        return made

    @staticmethod
    def argb(rgb, alpha):
        return ctypes.c_uint32(max(0, min(255, round(alpha * 255))) << 24 | rgb)

    def shape(self, x, y, w, h, r):
        path = self.new("CreatePath", 0)
        for dx, dy, turn in ((0, 0, 180), (w - 2 * r, 0, 270), (w - 2 * r, h - 2 * r, 0), (0, h - 2 * r, 90)):
            self.do("AddPathArc", path, float(x + dx), float(y + dy), 2.0 * r, 2.0 * r, float(turn), 90.0)
        self.do("ClosePathFigure", path)
        return path

    def fade(self, top, bottom):
        """From one (colour, strength) above to another below."""
        ends = [(self.F * 2)(0, -1), (self.F * 2)(0, self.h + 1)]
        return self.new("CreateLineBrush", *map(ctypes.byref, ends), self.argb(*top), self.argb(*bottom), 0)

    def fill(self, path, brush):
        self.do("FillPath", self.to, brush, path)
        self.do("DeleteBrush", brush)
        self.do("DeletePath", path)

    def pane(self, x, y, w, h, r, top, bottom):
        self.fill(self.shape(x, y, w, h, r), self.fade(top, bottom))

    def edge(self, x, y, w, h, r, top, bottom, width):
        brush, path = self.fade(top, bottom), self.shape(x, y, w, h, r)
        pen = self.new("CreatePen2", brush, float(width), 2)
        self.do("DrawPath", self.to, pen, path)
        self.do("DeletePen", pen)
        self.do("DeleteBrush", brush)
        self.do("DeletePath", path)

    def polygon(self, points, rgb, alpha):
        path = self.new("CreatePath", 0)
        self.do("AddPathPolygon", path, (self.F * (2 * len(points)))(*[v for p in points for v in p]), len(points))
        self.fill(path, self.new("CreateSolidFill", self.argb(rgb, alpha)))

    def outline(self, text):
        """The text as a shape 100 high, so that it moves and grows without a jump; and its width."""
        if text not in self.words:
            if len(self.words) > 60:
                for path, _ in self.words.values():
                    self.do("DeletePath", path)
                self.words = {}
            face = "Nirmala UI Semibold" if any("\u0900" <= c <= "\u0dff" for c in text) else "Segoe UI Semibold"
            if face not in self.families:
                try:
                    self.families[face] = self.new("CreateFontFamilyFromName", ctypes.c_wchar_p(face), None)
                except OSError:
                    self.families[face] = self.new("GetGenericFontFamilySansSerif")
            family, path, box = self.families[face], self.new("CreatePath", 0), (self.F * 4)()
            up, em = ctypes.c_uint16(), ctypes.c_uint16()
            self.do("GetCellAscent", family, 0, ctypes.byref(up))
            self.do("GetEmHeight", family, 0, ctypes.byref(em))
            top = (self.F * 4)(0, 35 - 100 * up.value / em.value, 0, 0)          # y 0 is the middle of its capitals
            self.do("AddPathString", path, ctypes.c_wchar_p(text), -1, family, 0, 100.0, ctypes.byref(top), self.format)
            self.do("GetPathWorldBounds", path, ctypes.byref(box), None, None)
            self.words[text] = path, box[0] + box[2]
        return self.words[text]

    def fit(self, text, size, room):
        """The text, shortened with an ellipsis to fit the room at this size."""
        wide = self.outline(text)[1] * size / 100
        if wide <= room:
            return text
        cut = int(len(text) * room / wide) + 2
        while cut > 1:
            cut -= 1
            short = text[:cut].rstrip() + "…"
            if self.outline(short)[1] * size / 100 <= room:
                return short
        return "…"

    def write(self, text, x, y, size, rgb, alpha):
        if not text or alpha < 0.01:
            return
        self.do("SetWorldTransform", self.to, self.matrix(size / 100, x, y))
        brush = self.new("CreateSolidFill", self.argb(rgb, alpha))
        self.do("FillPath", self.to, brush, self.outline(text)[0])
        self.do("DeleteBrush", brush)
        self.do("ResetWorldTransform", self.to)

    def matrix(self, scale, x, y):
        if not hasattr(self, "moved"):
            self.moved = self.new("CreateMatrix")
        self.do("SetMatrixElements", self.moved, float(scale), 0.0, 0.0, float(scale), float(x), float(y))
        return self.moved

    def picture(self, data):
        """A PNG in base64, or None."""
        make = ctypes.windll.shlwapi.SHCreateMemStream
        make.restype = ctypes.c_void_p
        try:
            raw = base64.b64decode(data)
            return self.new("LoadImageFromStream", ctypes.c_void_p(make(raw, len(raw)))) if raw else None      # ponytail: leaks the few KB of the stream per song
        except (OSError, ValueError):
            return None

    def show(self, handle):
        size, start = (ctypes.c_int32 * 2)(self.w, self.h), (ctypes.c_int32 * 2)()
        blend = (ctypes.c_ubyte * 4)(0, 0, 255, 1)
        ctypes.windll.user32.UpdateLayeredWindow(handle, None, None, size, self.dc, start, 0, blend, 2)


def setting(path, name, spare):
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion" + path) as key:
            return winreg.QueryValueEx(key, name)[0]
    except OSError:
        return spare


class Ghost:
    """Makes the pop-out see-through and lets the mouse through it, except over the album (hole, in parts of the window)."""
    def __init__(self):
        self.window, self.hole, self.over = None, None, None

    def find(self, program="spotify.exe"):
        """The pop-out is the largest window of Spotify's that always stays on top."""
        user, kernel, found = ctypes.windll.user32, ctypes.windll.kernel32, []
        kernel.OpenProcess.restype = wintypes.HANDLE

        def look(handle, _):
            if user.IsWindowVisible(handle) and user.GetWindowLongW(handle, -20) & 0x8:
                pid, name, size, r = wintypes.DWORD(), ctypes.create_unicode_buffer(260), wintypes.DWORD(260), wintypes.RECT()
                user.GetWindowThreadProcessId(handle, ctypes.byref(pid))
                process = wintypes.HANDLE(kernel.OpenProcess(0x1000, False, pid))
                if process:
                    kernel.QueryFullProcessImageNameW(process, 0, name, ctypes.byref(size))
                    kernel.CloseHandle(process)
                    user.GetWindowRect(handle, ctypes.byref(r))
                    if os.path.basename(name.value).lower() == program:
                        found.append(((r.right - r.left) * (r.bottom - r.top), handle))
            return True
        user.EnumWindows(ctypes.WINFUNCTYPE(ctypes.c_bool, wintypes.HWND, wintypes.LPARAM)(look), 0)
        return max(found)[1] if found else None

    def set(self, on, hole):
        self.hole = hole
        if on and not self.window:
            self.window, self.over = self.find(), None
        elif not on and self.window:
            self.style(255, False, False)
            self.window = None

    def style(self, strength, layered, through):
        user, window = ctypes.windll.user32, wintypes.HWND(self.window)
        now = user.GetWindowLongW(window, -20)
        user.SetWindowLongW(window, -20, now & ~0x80020 | (0x80000 if layered else 0) | (0x20 if through else 0))
        if layered:
            user.SetLayeredWindowAttributes(window, 0, strength, 2)

    def step(self):
        """Every few hundredths of a second: is the mouse over the album?"""
        user, r, mouse = ctypes.windll.user32, wintypes.RECT(), wintypes.POINT()
        if not user.IsWindow(wintypes.HWND(self.window)):
            self.window = None
            return
        user.GetWindowRect(wintypes.HWND(self.window), ctypes.byref(r))
        user.GetCursorPos(ctypes.byref(mouse))
        x, y = (mouse.x - r.left) / max(1, r.right - r.left), (mouse.y - r.top) / max(1, r.bottom - r.top)
        over = self.hole[0] <= x <= self.hole[2] and self.hole[1] <= y <= self.hole[3]
        if over != self.over:
            self.over = over
            self.style(215 if over else 105, True, not over)


def window():
    ctypes.windll.shcore.SetProcessDpiAwareness(1)
    import tkinter as tk
    user, HWND, RECT = ctypes.windll.user32, wintypes.HWND, wintypes.RECT
    user.GetForegroundWindow.restype = user.FindWindowW.restype = user.FindWindowExW.restype = user.GetParent.restype = user.WindowFromPoint.restype = user.GetAncestor.restype = HWND
    user.FindWindowExW.argtypes = [HWND, HWND, wintypes.LPCWSTR, wintypes.LPCWSTR]
    user.GetWindowRect.argtypes = [HWND, ctypes.POINTER(RECT)]
    user.GetParent.argtypes = [HWND]
    user.WindowFromPoint.argtypes = [wintypes.POINT]
    user.GetAncestor.argtypes = [HWND, wintypes.UINT]
    user.SetWindowPos.argtypes = [HWND, HWND] + [ctypes.c_int] * 4 + [wintypes.UINT]
    user.GetWindowLongW.argtypes = [HWND, ctypes.c_int]
    user.SetWindowLongW.argtypes = [HWND, ctypes.c_int, ctypes.c_long]

    def rect(handle):
        r = RECT()
        user.GetWindowRect(handle, ctypes.byref(r))
        return r.left, r.top, r.right, r.bottom

    def taskbar():
        bar = user.FindWindowW("Shell_TrayWnd", None)
        return (bar, *rect(bar)) if bar else (None, 0, 0, 0, 0)

    def in_sight():
        """Is the taskbar on the screen with nothing over it? No when it hid itself, or under a film or a game."""
        bar, left, top, right, bottom = taskbar()
        middle = (top + bottom) // 2
        return bool(bar) and any(user.GetAncestor(user.WindowFromPoint(wintypes.POINT(x, middle)), 2) == bar for x in (left + 3, (left + right) // 2, right - 3))

    song = Web.song
    root = tk.Tk()
    root.report_callback_exception = note
    root.withdraw()
    root.overrideredirect(True)
    root.title("Room Alone taskbar")
    _, left, top, right, bottom = taskbar()
    H = max(34, min(96, bottom - top - 8 or 48))
    k = H / 64
    W = round(min(640 * k, (right - left) * 0.4 or 640))
    song.side = round(40 * k)
    root.geometry(f"{W}x{H}+0+0")
    root.update_idletasks()
    handle = user.GetParent(root.winfo_id()) or root.winfo_id()
    user.SetWindowLongW(handle, -20, user.GetWindowLongW(handle, -20) | 0x80000 | 0x08000000 | 0x80 | 0x8)      # see-through, never takes the keyboard, not in Alt+Tab, on top
    front = user.GetForegroundWindow()
    root.geometry("+-9000+-9000")
    root.deiconify()                                                 # once, out of sight, so that Tk has it; from then on Windows shows and hides it
    root.update()
    user.ShowWindow(handle, 0)
    user.SetForegroundWindow(HWND(front))
    glass = Glass(W, H)
    try:
        with open(PLACE, encoding="utf-8") as f:
            place = json.load(f)
        place = [int(place["x"]), int(place["y"])]                   # y counts from the taskbar's top
    except (OSError, ValueError, KeyError, TypeError):
        place = None
    s = {"shown": False, "over": 0.0, "wants": False, "drag": None, "cover": None, "picture": None, "place": place, "at": None,
         "row": None, "key": None, "seen": None, "then": time.perf_counter(), "looked": 0.0, "light": 0}
    buttons = {kind: W - (118 - 42 * i) * k for i, kind in enumerate(("back", "play", "next"))}

    def home():
        """Left: after the weather, before the icons. With the icons on the left, beside the clock."""
        bar, left, top, right, bottom = taskbar()
        if setting(r"\Explorer\Advanced", "TaskbarAl", 1):
            return [left + round((200 if setting(r"\Explorer\Advanced", "TaskbarDa", 1) else 12) * k), (bottom - top - H) // 2]
        tray = user.FindWindowExW(bar, None, "TrayNotifyWnd", None)
        return [(rect(tray)[0] if tray else right - 300) - W - 10, (bottom - top - H) // 2]

    def put(x, y):
        s["at"] = x, y
        user.SetWindowPos(handle, HWND(-1), x, y, W, H, 0x0010)       # each time on top again: the taskbar climbs over it at every click

    def settle():
        x, y = s["place"] or home()
        x, y = max(0, min(root.winfo_screenwidth() - W, x)), max(0, min(root.winfo_screenheight() - H, y + taskbar()[2]))
        put(x, y)

    def draw(row, over):
        now, moving = song.now, bool(song.now.get("move"))
        light = s["light"]
        ink = 0x16181C if light else colour((now.get("colours") or [None] * 2)[1], 0xF3EFE8)
        total = float(now.get("total") or 0)
        done = max(0.0, min(1.0, song.at() / total)) if total else 0.0
        name, artist = str(now.get("name") or ""), str(now.get("artist") or "")
        seen = (round(row, 3), round(over, 3), round(done * W * 4), now.get("playing"), now.get("line"), name, artist, ink, moving, song.key, song.cover)
        if seen == s["seen"]:
            return
        s["seen"] = seen
        glass.do("GraphicsClear", glass.to, glass.argb(0, 0))
        lit = 0.05 * over
        glass.pane(0, 0, W, H, 13 * k, (0xFFFFFF, (0.50 if light else 0.15) + lit), (0xFFFFFF, (0.28 if light else 0.055) + lit))
        glass.edge(0.75, 0.75, W - 1.5, H - 1.5, 12.5 * k, (0xFFFFFF, 0.95 if moving else 0.42), (0xFFFFFF, 0.95 if moving else 0.09), 2 if moving else 1.2)
        if s["cover"] != song.cover:
            if s["picture"]:
                glass.do("DisposeImage", s["picture"])
            s["cover"], s["picture"] = song.cover, glass.picture(song.cover)
        side, x = 40 * k, 76 * k
        if s["picture"] and song.key == now.get("key"):
            glass.do("DrawImageRect", glass.to, s["picture"], 14 * k, 10 * k, side, side)
        else:
            glass.pane(14 * k, 10 * k, side, side, 7 * k, (ink, 0.16), (ink, 0.10))
            glass.write("♪", 28 * k, 30 * k, 17 * k, ink, 0.7)
        words, info = 1 - over, over
        if moving:
            words = info = 0
            glass.write(glass.fit("Drag me to my place, then press “Fix it here” in Spotify", 14 * k, W - x - 20 * k), x, 30 * k, 14 * k, ink, 1)
        room = W - x - 20 * k
        if song.timed():
            # At the right end, what is playing; the lyrics keep the rest.
            tags = [(glass.fit(text, size * k, 170 * k), y, size * k, strong) for text, y, size, strong in ((name, 22, 13, 0.85), (artist, 39, 11.5, 0.5)) if text]
            wide = [glass.outline(text)[1] * size / 100 for text, _, size, _ in tags]
            for (text, y, size, strong), w in zip(tags, wide):
                glass.write(text, W - 20 * k - w, y * k, size, ink, words * strong)
            room -= max(wide, default=0) + 22 * k
            for n in range(math.floor(row) - 1, math.floor(row) + 4):
                off = n - row
                near = max(0.0, 1 - abs(off))
                strong = words * (0.5 + 0.5 * near) * max(0.0, min(1.0, (1.75 - abs(off)) / 0.7))
                if strong > 0.01 and song.line(n):
                    small = max(0.84, min(1, room / (glass.outline(song.line(n))[1] * 0.15 * k)))      # a long line may be a little smaller before it is cut
                    size = (11.5 + 3.5 * near) * k * small
                    glass.write(glass.fit(song.line(n), 15 * k * small, room), x, (30 + off * 17.5) * k, size, ink, strong)
        else:
            glass.write(glass.fit(name, 15 * k, room), x, 21 * k, 15 * k, ink, words)
            glass.write(glass.fit(artist, 12 * k, room), x, 41 * k, 12 * k, ink, words * 0.6)
        if info > 0.01:
            space = buttons["back"] - 30 * k - x
            short = glass.fit(name, 15 * k, space * (0.62 if artist else 1))
            glass.write(short, x, 30 * k, 15 * k, ink, info)
            after = glass.outline(short)[1] * 0.15 * k + 14 * k
            glass.write(glass.fit(artist, 12.5 * k, space - after), x + after, 30 * k, 12.5 * k, ink, info * 0.62)
            for kind, bx in buttons.items():
                r, y, a = (17 if kind == "play" else 15) * k, 30 * k, 5.6 * k
                glass.pane(bx - r, y - r, 2 * r, 2 * r, r, (ink, 0.24 * info), (ink, 0.10 * info))
                if kind == "play" and now.get("playing"):
                    for dx in (-4.6, 1.4):
                        glass.pane(bx + dx * k, y - a, 3.2 * k, 2 * a, 1.2 * k, (ink, info), (ink, info))
                elif kind == "play":
                    glass.polygon([(bx - 3.8 * k, y - a), (bx - 3.8 * k, y + a), (bx + 6 * k, y)], ink, info)
                else:
                    d = 1 if kind == "next" else -1
                    glass.polygon([(bx - d * 4.6 * k, y - 5 * k), (bx - d * 4.6 * k, y + 5 * k), (bx + d * 3 * k, y)], ink, info)
                    glass.pane(bx + d * 4.2 * k - 1 * k, y - 5 * k, 2 * k, 10 * k, 0.9 * k, (ink, info), (ink, info))
        if now.get("line") is False:
            return glass.show(handle)
        long, y = W - 28 * k, H - 6 * k
        glass.pane(14 * k, y, long, 2 * k, k * 0.99, (ink, 0.18), (ink, 0.18))
        if done * long > 2 * k:
            glass.pane(14 * k, y, done * long, 2 * k, k * 0.99, (ink, 0.85), (ink, 0.85))
        glass.show(handle)

    def frame():
        wait = 1000
        try:
            wait = step()
        except Exception:                                            # tried again in a second
            note()
        root.after(wait, frame)

    def step():
        now, then = time.perf_counter(), s["then"]
        s["then"], passed = now, min(0.05, now - then)
        if now - s["looked"] > 0.1:
            s["looked"] = now
            wanted = song.alive() and in_sight()
            s["light"] = setting(r"\Themes\Personalize", "SystemUsesLightTheme", 0)
            if wanted != s["shown"]:
                s.update(shown=wanted, seen=None, at=None, over=0.0, wants=False, drag=None)
                user.ShowWindow(handle, 4 if wanted else 0)          # shown without taking the keyboard
            if wanted and not s["drag"]:
                settle()
        if not s["shown"]:
            return 100
        aim = song.index() if song.timed() else 0
        if s["key"] != song.key or s["row"] is None:
            s["key"], s["row"] = song.key, float(aim)
        if abs(aim - s["row"]) > 2:                                  # another place in the song: only the last bit of the way
            s["row"] = aim - math.copysign(1, aim - s["row"])
        ease = lambda value, to, speed: to if abs(to - value) < 0.002 else to + (value - to) * math.exp(-passed * speed)
        s["row"], s["over"] = ease(s["row"], aim, 7.5), ease(s["over"], 1.0 if s["wants"] else 0.0, 14)
        draw(s["row"], s["over"])
        if s["row"] != aim or s["over"] not in (0.0, 1.0):
            ctypes.windll.dwmapi.DwmFlush()                          # one picture for each of the screen's
            return 1
        return 40

    def press(e):
        if song.now.get("move"):
            x, y = s["at"]
            s["drag"] = e.x_root - x, e.y_root - y
        else:
            kind = min(buttons, key=lambda b: abs(buttons[b] - e.x))
            if s["over"] > 0.5 and abs(buttons[kind] - e.x) <= 20 * k:
                song.presses.put(kind)

    def drag(e):
        if s["drag"]:
            x = max(0, min(root.winfo_screenwidth() - W, e.x_root - s["drag"][0]))
            y = max(0, min(root.winfo_screenheight() - H, e.y_root - s["drag"][1]))
            s["place"] = [x, y - taskbar()[2]]
            put(x, y)

    def drop(_):
        if s["drag"]:
            s["drag"] = None
            with open(PLACE, "w", encoding="utf-8") as f:
                json.dump({"x": s["place"][0], "y": s["place"][1]}, f)

    root.bind("<Enter>", lambda _: s.update(wants=True))
    root.bind("<Leave>", lambda _: s.update(wants=False))
    root.bind("<Button-1>", press)
    root.bind("<B1-Motion>", drag)
    root.bind("<ButtonRelease-1>", drop)

    def reset():
        s.update(place=None, at=None)
        if os.path.exists(PLACE):
            os.remove(PLACE)
    song.reset = lambda: root.after(0, reset)
    ghost = Ghost()

    def haunt():
        try:
            if ghost.window:
                ghost.step()
        except Exception:
            note()
        root.after(60 if ghost.window else 250, haunt)
    song.ghost = lambda on, hole: root.after(0, ghost.set, on, hole)
    haunt()
    frame()
    try:
        root.mainloop()
    finally:
        ghost.set(False, None)


def check():
    s = Song()
    near = lambda: tuple(s.line(s.index() + d) for d in (-1, 0, 1))
    assert not s.alive() and not s.timed()
    assert s.tell({"key": "a", "at": 0, "playing": False})["need"]
    s.song({"key": "a", "lines": [{"at": 1000, "text": "one"}, {"at": 2000, "text": ""}, {"at": 3000, "text": "three"}, {"at": None, "text": "x"}]})
    assert not s.tell({"key": "a", "at": 0, "playing": False})["need"] and s.alive() and s.timed()
    assert near() == ("", "♪", "one")
    s.tell({"key": "a", "at": 2100, "playing": False})
    assert near() == ("one", "♪", "three")
    s.tell({"key": "a", "at": 9000, "playing": False})
    assert near() == ("♪", "three", "")
    s.tell({"key": "a", "at": 900, "playing": True})
    s.heard -= 2.2
    assert near()[1] == "three"                                  # its own clock runs on between two messages
    s.heard_from()
    assert near()[1] == "three"
    s.heard -= QUIET + 1
    assert not s.alive()
    s.waiting = 1
    assert s.alive()                                             # minimised and paused: silent, but there
    s.tell({"key": "b", "at": 0})
    assert not s.timed()                                         # never the last song's words
    g = Glass(200, 60)
    assert g.fit("short", 10, 100) == "short" and g.fit("a very long line " * 9, 10, 100).endswith("…") and g.outline("यह रात")[1] > 50
    assert g.picture("bm8=") is None and colour("red", 5) == 5 and colour("#0000ff", 5) == 255
    print("ok")


if __name__ == "__main__":
    if "--check" in sys.argv:
        check()
    else:
        Web.song = Song()
        try:
            server = Server(("127.0.0.1", PORT), Web)
        except OSError:
            sys.exit()                                           # it runs already
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            window()
        except Exception:
            note()
