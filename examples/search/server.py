"""A tiny search page with timing bugs. Run: python3 server.py [port]"""
import http.server
import json
import pathlib
import secrets
import sys
import time
import urllib.parse

PAGE = pathlib.Path(__file__).with_name("index.html").read_bytes()


class Search(http.server.BaseHTTPRequestHandler):
    polls = 0

    def do_GET(self):
        url = urllib.parse.urlparse(self.path)
        if url.path == "/":
            # The page can read the first one, only the server the second.
            cookies = [f"visitor={secrets.token_hex(4)}; Path=/", "session=for-the-server-only; Path=/; HttpOnly"]
            return self.reply("text/html", PAGE, cookies)
        if url.path == "/worker.js":
            return self.reply("text/javascript", b"onfetch = () => {};")
        answer = None
        if url.path == "/api/search":
            text = urllib.parse.parse_qs(url.query)["q"][0]
            # Short searches match more, so they take longer.
            time.sleep(0.6 if len(text) == 1 else 0.05)
            answer = {"text": text}
        elif url.path == "/api/user":
            time.sleep(0.8)
            answer = {"name": "Ada"}
        elif url.path == "/api/job":
            Search.polls += 1
            answer = {"steps": ["done"] * Search.polls if Search.polls < 3 else None}
        elif url.path == "/api/report":
            time.sleep(1.2)
        elif url.path == "/api/list":
            return self.reply("application/json", b'["pen", "mug"]', pause=1)
        elif url.path == "/api/news":
            return self.reply("text/event-stream", b"data: 1\n\ndata: 2\n\n", pause=60)
        elif url.path == "/api/story":
            return self.reply("text/plain; charset=utf-8", "Once upön".encode(), pause=0.5, tell_length=False)
        elif url.path == "/api/log":
            return self.reply("application/x-ndjson", b'{"n": 1}{"n": 2}', pause=60, tell_length=False)
        elif url.path == "/api/files":
            answer = {"files": ["notes.txt"]}
        elif url.path == "/api/total":
            answer = {"total": 2}
        self.reply("application/json", json.dumps(answer).encode())

    def do_POST(self):
        self.rfile.read(int(self.headers["Content-Length"]))
        self.reply("application/json", b'{"stars": 1}')

    def reply(self, kind, body, cookies=(), pause=0, tell_length=True):
        self.send_response(200)
        self.send_header("Content-Type", kind)
        if tell_length:
            self.send_header("Content-Length", str(len(body)))
        for cookie in cookies:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        # Half of the body now, the rest later.
        self.wfile.write(body[: len(body) // 2])
        time.sleep(pause)
        self.wfile.write(body[len(body) // 2 :])

    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 3002), Search)
print(f"http://127.0.0.1:{server.server_address[1]}/", flush=True)
server.serve_forever()
