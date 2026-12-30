"""A tiny shop with a real bug: an expired coupon breaks the page. Run: python3 server.py [port]"""
import gzip
import http.server
import json
import pathlib
import sys

PAGE = pathlib.Path(__file__).with_name("index.html").read_bytes()
PRODUCTS = [{"id": 1, "name": "Mug", "price": 12}, {"id": 2, "name": "Shirt", "price": 30}]


class Shop(http.server.BaseHTTPRequestHandler):
    def reply(self, body, kind="application/json", status=200):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        if "gzip" in self.headers.get("Accept-Encoding", ""):
            body = gzip.compress(body)
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/":
            self.reply(PAGE, "text/html; charset=utf-8")
        elif self.path == "/api/products":
            self.reply(json.dumps(PRODUCTS).encode())
        else:
            self.reply(b"{}", status=404)

    def do_POST(self):
        sent = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        # The bug: an unknown coupon answers null, and the page does not expect that.
        discount = 5 if sent.get("code") == "SAVE5" else None
        self.reply(json.dumps({"discount": discount}).encode())

    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 3000), Shop)
print(f"http://127.0.0.1:{server.server_port}/", flush=True)
server.serve_forever()
