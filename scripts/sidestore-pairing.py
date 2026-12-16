"""Read this Mac's lockdown pair record for an iPhone from usbmuxd and write a SideStore pairing file."""
import plistlib, socket, struct, sys

udid, out = sys.argv[1], sys.argv[2]
req = plistlib.dumps({"MessageType": "ReadPairRecord", "PairRecordID": udid,
                      "ClientVersionString": "pairfile", "ProgName": "pairfile"})
s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
s.connect("/var/run/usbmuxd")
s.sendall(struct.pack("<IIII", 16 + len(req), 1, 8, 1) + req)

def recv(n):
    b = b""
    while len(b) < n:
        chunk = s.recv(n - len(b))
        if not chunk:
            raise SystemExit("usbmuxd closed the connection")
        b += chunk
    return b

length, *_ = struct.unpack("<IIII", recv(16))
resp = plistlib.loads(recv(length - 16))
if "PairRecordData" not in resp:
    raise SystemExit(f"no pair record: {resp}")
record = plistlib.loads(resp["PairRecordData"])
record["UDID"] = udid  # SideStore needs the device id inside the file
with open(out, "wb") as f:
    plistlib.dump(record, f)
print("wrote", out, "keys:", sorted(record))
