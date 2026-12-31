"""A list of orders on several pages, which loses its filter. Run: python3 server.py [port]"""
import http.server
import itertools
import pathlib
import sys

PAGE = pathlib.Path(__file__).with_name("index.html").read_bytes()
counted = itertools.count(1)


class Orders(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body = str(next(counted)).encode() if self.path == "/count" else PAGE
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 3004), Orders)
print(f"http://127.0.0.1:{server.server_port}/", flush=True)
server.serve_forever()
