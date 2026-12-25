"""Small local web server.

    python tests/serve.py    the site on http://127.0.0.1:8801, the way Cloudflare Pages serves it
                             (_headers applied, /card.html moves to /card)
"""
import functools
import http.server
import pathlib
import threading

SITE = pathlib.Path(__file__).parent.parent / "site"


def read_headers(path):
    rules, headers = [], None
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("/"):
            headers = []
            rules.append((line.strip(), headers))
        elif line.strip():
            name, value = line.strip().split(": ", 1)
            headers.append((name, value))
    return rules


class Plain(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class LikeCloudflare(Plain):
    rules = []

    def send_head(self):
        path, _, query = self.path.partition("?")
        if path.endswith(".html"):
            clean = path[:-5].removesuffix("index")
            self.send_response(308)
            self.send_header("Location", clean + ("?" + query if query else ""))
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        if (pathlib.Path(self.directory) / (path.lstrip("/") + ".html")).is_file():
            self.path = path + ".html"
        return super().send_head()

    def end_headers(self):
        path = self.path.partition("?")[0]
        for pattern, headers in self.rules:
            if path == pattern or (pattern.endswith("*") and path.startswith(pattern[:-1])):
                for name, value in headers:
                    self.send_header(name, value)
        super().end_headers()


def start(folder, like_cloudflare=False, port=0):
    handler = Plain
    if like_cloudflare:
        handler = type("Handler", (LikeCloudflare,), {"rules": read_headers(folder / "_headers")})
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(handler, directory=str(folder)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_port}"


if __name__ == "__main__":
    server, url = start(SITE, like_cloudflare=True, port=8801)
    print(f"Open {url}  (Ctrl+C to stop)")
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        server.shutdown()
