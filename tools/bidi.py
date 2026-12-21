# Minimal WebDriver BiDi client for headless Firefox, standard library only.
# Copied from Sounding (tools/bidi.py); this copy also keeps the browser offline
# and sets its locale to en-GB.
import base64, json, os, socket, struct, subprocess, time


class WS:
    def __init__(self, host, port, path):
        self.s = socket.create_connection((host, port))
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((f"GET {path} HTTP/1.1\r\nHost: {host}:{port}\r\nUpgrade: websocket\r\n"
                        f"Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        head = b""
        while b"\r\n\r\n" not in head:
            head += self.s.recv(1)
        if b" 101 " not in head.split(b"\r\n")[0]:
            raise RuntimeError(head.decode(errors="replace"))

    def _read(self, n):
        b = b""
        while len(b) < n:
            c = self.s.recv(n - len(b))
            if not c:
                raise EOFError
            b += c
        return b

    def send(self, text):
        p = text.encode()
        h = bytes([0x81])
        n = len(p)
        if n < 126: h += bytes([0x80 | n])
        elif n < 65536: h += bytes([0x80 | 126]) + struct.pack(">H", n)
        else: h += bytes([0x80 | 127]) + struct.pack(">Q", n)
        mask = os.urandom(4)
        self.s.sendall(h + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(p)))

    def recv(self):
        data = b""
        while True:
            b1, b2 = self._read(2)
            n = b2 & 0x7F
            if n == 126: n = struct.unpack(">H", self._read(2))[0]
            elif n == 127: n = struct.unpack(">Q", self._read(8))[0]
            payload = self._read(n)
            op = b1 & 0x0F
            if op == 9:  # ping
                continue
            data += payload
            if b1 & 0x80:
                return data.decode()


# Keep the test browser off the internet: anything that is not 127.0.0.1 goes to a
# closed local port, and Firefox's own background services are switched off.
OFFLINE_PREFS = "".join(f'user_pref("{k}", {v});\n' for k, v in [
    ("network.proxy.type", 1), ("network.proxy.http", '"127.0.0.1"'), ("network.proxy.http_port", 9),
    ("network.proxy.ssl", '"127.0.0.1"'), ("network.proxy.ssl_port", 9), ("network.proxy.share_proxy_settings", "true"),
    ("network.proxy.no_proxies_on", '"127.0.0.1,localhost"'), ("toolkit.telemetry.enabled", "false"),
    ("datareporting.healthreport.uploadEnabled", "false"), ("datareporting.policy.dataSubmissionEnabled", "false"),
    ("app.normandy.enabled", "false"), ("app.update.enabled", "false"), ("extensions.update.enabled", "false"),
    ("browser.safebrowsing.malware.enabled", "false"), ("browser.safebrowsing.phishing.enabled", "false"),
    ("browser.safebrowsing.downloads.enabled", "false"), ("network.captive-portal-service.enabled", "false"),
    ("network.connectivity-service.enabled", "false"), ("services.settings.server", '"http://127.0.0.1:9/"'),
    ("network.dns.disablePrefetch", "true"), ("network.prefetch-next", "false")])


# Dates in form fields follow the system locale. Fixed here, so they look the same on every computer.
LOCALE = "en_GB.UTF-8"
LOCALE_PREFS = 'user_pref("intl.regional_prefs.use_os_locales", true);\n'


class Browser:
    def __init__(self, profile, size=(1280, 800), dpr=1, port=9333):
        os.makedirs(profile, exist_ok=True)
        open(os.path.join(profile, "user.js"), "w").write(f'user_pref("layout.css.devPixelsPerPx", "{dpr}");\n' + OFFLINE_PREFS + LOCALE_PREFS)
        self.proc = subprocess.Popen(["firefox", "--headless", "--no-remote", "--profile", profile,
                                      "--width", str(size[0]), "--height", str(size[1]),
                                      "--remote-debugging-port", str(port)],
                                     env={**os.environ, "LC_ALL": LOCALE, "LANG": LOCALE},
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            try:
                self.ws = WS("127.0.0.1", port, "/session"); break
            except (ConnectionRefusedError, RuntimeError, OSError):
                time.sleep(0.3)
        else:
            raise RuntimeError("Firefox remote agent did not start")
        self.i = 0
        self.cmd("session.new", {"capabilities": {}})
        self.ctx = self.cmd("browsingContext.getTree", {})["contexts"][0]["context"]

    def cmd(self, method, params):
        self.i += 1
        self.ws.send(json.dumps({"id": self.i, "method": method, "params": params}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get("id") == self.i:
                if m.get("type") == "error":
                    raise RuntimeError(f"{method}: {m.get('error')} {m.get('message')}")
                return m["result"]

    def go(self, url):
        self.cmd("browsingContext.navigate", {"context": self.ctx, "url": url, "wait": "complete"})

    def js(self, expr):
        """Run an async function body in the page and return its JSON result."""
        r = self.cmd("script.evaluate", {"expression": f"(async()=>JSON.stringify(await (async()=>{{{expr}}})()))()",
                                         "target": {"context": self.ctx}, "awaitPromise": True})
        if r.get("type") == "exception":
            raise RuntimeError(r["exceptionDetails"].get("text"))
        v = r["result"].get("value")
        return json.loads(v) if isinstance(v, str) else None

    def shot(self, path, x, y, w, h):
        r = self.cmd("browsingContext.captureScreenshot", {"context": self.ctx, "origin": "document",
                                                           "clip": {"type": "box", "x": x, "y": y, "width": w, "height": h}})
        open(path, "wb").write(base64.b64decode(r["data"]))

    def close(self):
        try: self.cmd("browser.close", {})
        except Exception: pass
        self.proc.wait(timeout=20)
