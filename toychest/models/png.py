"""Smaller PNG transport without changing any pixels, metadata or recorded frames."""

from functools import lru_cache
import struct
import zlib


@lru_cache(maxsize=128)
def lossless_png(data):
    """Recompress only the IDAT zlib stream; keep its decoded scanlines identical.

    Browser PNGs can make a full-history request exceed a gateway's body limit.
    This preserves PNG filtering, colour type, alpha and every non-IDAT chunk.
    Original observation bytes stay in the agent history and on disk. Invalid,
    animated or unexpectedly large images are passed through unchanged.
    """
    if not data.startswith(b'\x89PNG\r\n\x1a\n'):
        return data
    chunks, compressed, offset = [], [], 8
    try:
        while offset < len(data):
            size = struct.unpack('>I', data[offset:offset + 4])[0]
            end = offset + size + 12
            if end > len(data):
                return data
            kind = data[offset + 4:offset + 8]
            payload = data[offset + 8:end - 4]
            if zlib.crc32(kind + payload) != struct.unpack('>I', data[end - 4:end])[0]:
                return data
            if kind == b'acTL':
                return data
            chunks.append((kind, data[offset:end]))
            if kind == b'IDAT':
                compressed.append(payload)
            offset = end
        if not chunks or chunks[0][0] != b'IHDR' or chunks[-1][0] != b'IEND' or not compressed:
            return data
        decoder = zlib.decompressobj()
        scanlines = decoder.decompress(b''.join(compressed), 64 * 1024 * 1024 + 1)
        if not decoder.eof or decoder.unused_data or len(scanlines) > 64 * 1024 * 1024:
            return data
        payload = zlib.compress(scanlines, 9)
        replacement = (struct.pack('>I', len(payload)) + b'IDAT' + payload
                       + struct.pack('>I', zlib.crc32(b'IDAT' + payload)))
        result = [data[:8]]
        inserted = False
        for kind, original in chunks:
            if kind == b'IDAT':
                if not inserted:
                    result.append(replacement)
                    inserted = True
            else:
                result.append(original)
        candidate = b''.join(result)
        return candidate if len(candidate) < len(data) else data
    except (ValueError, struct.error, zlib.error):
        return data
