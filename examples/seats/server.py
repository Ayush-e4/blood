"""Books seats, with bugs that depend on where the mouse is. Run: python3 server.py [port]"""
import http.server
import json
import pathlib
import sys

PAGE = pathlib.Path(__file__).with_name("index.html").read_bytes()
MENUS = {"/api/view": ["Small", "Large"], "/api/help": ["Manual", "Contact"]}


class Seats(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        kind, body = "text/html; charset=utf-8", PAGE
        if self.path in MENUS:
            kind, body = "application/json", json.dumps(MENUS[self.path]).encode()
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 3004), Seats)
print(f"http://127.0.0.1:{server.server_address[1]}/", flush=True)
server.serve_forever()
