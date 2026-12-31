"""A ticket shop made of web components, with a bug inside one. Run: python3 server.py [port]"""
import http.server
import json
import pathlib
import sys

PAGE = pathlib.Path(__file__).with_name("index.html").read_bytes()
SEATS = [{"name": "Stalls", "price": 20}, {"name": "Balcony", "price": None}]


class Tickets(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/":
            self.reply("text/html; charset=utf-8", PAGE)
        elif self.path == "/api/seats":
            self.reply("application/json", json.dumps(SEATS).encode())
        else:
            self.reply("application/json", b"{}", 404)

    def reply(self, kind, body, status=200):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 3003), Tickets)
print(f"http://127.0.0.1:{server.server_port}/", flush=True)
server.serve_forever()
