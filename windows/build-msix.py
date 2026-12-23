#!/usr/bin/env python3
"""Build OCHAGWU Data Bundle Guard MSIX on Linux (MakeAppx-equivalent).

Usage: python3 windows/build-msix.py [version]   e.g. 1.0.0.0

Container format follows the proven calculus-calculator builder: ZIP64
end-of-central-directory, payload compressed in independent 64 KiB raw
DEFLATE blocks (Z_FULL_FLUSH per block), AppxBlockMap.xml with LfhSize,
per-block compressed Size and SHA-256 of each uncompressed block.
Unsigned: Microsoft Store re-signs on submission.

IMPORTANT: Identity Name/Publisher below are PLACEHOLDERS. Before any
Store submission, reserve the app name in Partner Center and replace
Identity Name + Publisher with the exact values Partner Center issues
for OCHAGWU, then rebuild. Do not submit with placeholder identity.
"""
import base64, binascii, hashlib, os, struct, sys, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERSION = sys.argv[1] if len(sys.argv) > 1 else "1.0.0.0"
BLOCK = 65536
DOS_DATE = 33  # 1980-01-01, as MakeAppx writes; time 0
EXE_NAME = "DataBundleGuard.exe"

MANIFEST = """<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
  xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
  xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
  IgnorableNamespaces="uap rescap">
  <Identity Name="OCHAGWU.DataBundleGuard" Publisher="CN=Isaac Ochagwu Ijachi"
    Version="{version}" ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>OCHAGWU Data Bundle Guard</DisplayName>
    <PublisherDisplayName>OCHAGWU</PublisherDisplayName>
    <Logo>Assets\\StoreLogo.png</Logo>
  </Properties>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.17763.0" MaxVersionTested="10.0.26100.0" />
  </Dependencies>
  <Resources><Resource Language="en-us" /></Resources>
  <Applications>
    <Application Id="DataBundleGuard" Executable="{exe}" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="OCHAGWU Data Bundle Guard"
        Description="Know your daily data budget. English and Pidgin, free and offline."
        BackgroundColor="transparent"
        Square150x150Logo="Assets\\Square150x150Logo.png"
        Square44x44Logo="Assets\\Square44x44Logo.png">
        <uap:DefaultTile Wide310x150Logo="Assets\\Wide310x150Logo.png"
          Square310x310Logo="Assets\\Square310x310Logo.png" />
      </uap:VisualElements>
    </Application>
  </Applications>
  <Capabilities>
    <rescap:Capability Name="runFullTrust" />
  </Capabilities>
</Package>
"""

CONTENT_TYPES = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="exe" ContentType="application/octet-stream"/><Default Extension="png" ContentType="image/png"/><Default Extension="xml" ContentType="application/xml"/></Types>\r
"""


def block_deflate(data):
    comp = zlib.compressobj(6, zlib.DEFLATED, -15)
    segments = []
    for i in range(0, len(data), BLOCK):
        segments.append(comp.compress(data[i:i + BLOCK]) + comp.flush(zlib.Z_FULL_FLUSH))
    return b"".join(segments) + comp.flush(zlib.Z_FINISH), [len(s) for s in segments]


def prepare(name, data):
    compressed, seg_sizes = block_deflate(data) if data else (b"", [])
    if data and len(compressed) < len(data):
        return {"name": name, "data": data, "method": 8,
                "stored": compressed, "block_sizes": seg_sizes}
    return {"name": name, "data": data, "method": 0, "stored": data,
            "block_sizes": [None] * max(1, -(-len(data) // BLOCK))}


def blockmap_xml(entries):
    lines = ['<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
             '<BlockMap xmlns="http://schemas.microsoft.com/appx/2010/blockmap" '
             'HashMethod="http://www.w3.org/2001/04/xmlenc#sha256">']
    for e in entries:
        name = e["name"].replace("/", "\\")
        lfh_size = 30 + len(e["name"].encode())
        lines.append(f'  <File Name="{name}" Size="{len(e["data"])}" LfhSize="{lfh_size}">')
        blocks = [e["data"][i:i + BLOCK] for i in range(0, len(e["data"]), BLOCK)] or [b""]
        for block, seg_size in zip(blocks, e["block_sizes"]):
            digest = base64.b64encode(hashlib.sha256(block).digest()).decode()
            size_attr = f' Size="{seg_size}"' if seg_size is not None else ""
            lines.append(f'    <Block Hash="{digest}"{size_attr}/>')
        lines.append("  </File>")
    lines.append("</BlockMap>")
    return ("\r\n".join(lines) + "\r\n").encode()


def write_msix(path, entries):
    out = bytearray(); central = []
    for e in entries:
        name = e["name"].encode()
        crc = binascii.crc32(e["data"]) & 0xFFFFFFFF
        offset = len(out)
        out += struct.pack("<IHHHHHIIIHH", 0x04034B50, 20, 0, e["method"],
                           0, DOS_DATE, crc, len(e["stored"]), len(e["data"]),
                           len(name), 0)
        out += name; out += e["stored"]
        central.append(struct.pack(
            "<IHHHHHHIIIHHHHHII", 0x02014B50, 45, 20, 0, e["method"],
            0, DOS_DATE, crc, len(e["stored"]), len(e["data"]),
            len(name), 0, 0, 0, 0, 0, offset) + name)
    cd_offset = len(out); cd = b"".join(central); out += cd
    zip64_offset = len(out)
    out += struct.pack("<IQHHIIQQQQ", 0x06064B50, 44, 45, 45, 0, 0,
                       len(entries), len(entries), len(cd), cd_offset)
    out += struct.pack("<IIQI", 0x07064B50, 0, zip64_offset, 1)
    out += struct.pack("<IHHHHIIH", 0x06054B50, 0, 0, 0xFFFF, 0xFFFF,
                       0xFFFFFFFF, 0xFFFFFFFF, 0)
    with open(path, "wb") as fh:
        fh.write(out)
    return len(out)


def main():
    exe_src = os.path.join(ROOT, "windows", "dist", "DataBundleGuard",
                           "DataBundleGuard-win_x64.exe")
    if not os.path.exists(exe_src):
        sys.exit("Build the EXE first: windows/build-windows.sh")
    payload = {"AppxManifest.xml": MANIFEST.format(version=VERSION, exe=EXE_NAME).encode(),
               EXE_NAME: open(exe_src, "rb").read()}
    assets_dir = os.path.join(ROOT, "windows", "msix-assets")
    for name in sorted(os.listdir(assets_dir)):
        if name.endswith(".png"):
            payload[f"Assets/{name}"] = open(os.path.join(assets_dir, name), "rb").read()
    payload_entries = [prepare(name, payload[name]) for name in sorted(payload)]
    entries = payload_entries + [
        prepare("[Content_Types].xml", CONTENT_TYPES.encode()),
        prepare("AppxBlockMap.xml", blockmap_xml(payload_entries)),
    ]
    for e in entries[-2:]:  # footprint files always stored, as MakeAppx writes
        e.update(method=0, stored=e["data"])
    os.makedirs(os.path.join(ROOT, "builds"), exist_ok=True)
    out = os.path.join(ROOT, "builds", f"OchagwuDataBundleGuard_{VERSION}_x64.msix")
    size = write_msix(out, entries)
    print(out, size, "(unsigned; placeholder identity — see docstring)")


if __name__ == "__main__":
    main()
