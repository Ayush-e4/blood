"""A tiny live chat with a real bug: an unknown room breaks the page. Run: python3 server.py [port]"""
import base64
import hashlib
import json
import pathlib
import socketserver
import sys

PAGE = pathlib.Path(__file__).with_name("index.html").read_bytes()
MAGIC = b"258EAFA5-E914-47DA-95CA-C5AB0DC85B11"


class Chat(socketserver.StreamRequestHandler):
    def handle(self):
        path = self.rfile.readline().split()[1:2]
        headers = {}
        while (line := self.rfile.readline().strip()):
            name, _, value = line.partition(b":")
            headers[name.lower()] = value.strip()
        if path == [b"/live"]:
            self.live(headers[b"sec-websocket-key"])
        else:
            head = f"HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: {len(PAGE)}\r\nConnection: close\r\n\r\n"
            self.wfile.write(head.encode() + PAGE)

    def send(self, kind, body):
        self.wfile.write(bytes([0x80 | kind, len(body)]) + body)

    def live(self, key):
        accept = base64.b64encode(hashlib.sha1(key + MAGIC).digest()).decode()
        self.wfile.write(f"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n".encode())
        self.send(1, json.dumps({"hello": "wörld"}).encode())
        self.send(2, bytes([0, 255, 7]))
        while (start := self.rfile.read(2)) and start[0] & 15 != 8:
            mask = self.rfile.read(4)
            body = bytes(b ^ mask[i % 4] for i, b in enumerate(self.rfile.read(start[1] & 127)))
            asked = json.loads(body)
            # The bug: an unknown room answers with no people, and the page does not expect that.
            people = ["Ada"] if asked["room"] == "lobby" else None
            self.send(1, json.dumps({"id": asked["id"], "people": people}).encode())


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


server = Server(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 3001), Chat)
print(f"http://127.0.0.1:{server.server_address[1]}/", flush=True)
server.serve_forever()
