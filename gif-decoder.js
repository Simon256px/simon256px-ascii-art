/**
 * Animated GIF frame decoder.
 * Uses native ImageDecoder API when available, with a pure-JS GIF87a/89a LZW
 * fallback so animated GIFs work offline in every browser (Chrome, Edge, Firefox).
 */
(function (global) {
  async function decodeWithImageDecoder(buffer) {
    const decoder = new ImageDecoder({ data: buffer, type: "image/gif" });
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    const count = track.frameCount;
    const frames = [];
    let width = 0;
    let height = 0;

    for (let i = 0; i < count; i++) {
      const { image } = await decoder.decode({ frameIndex: i });
      width = image.displayWidth;
      height = image.displayHeight;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0);
      const delayMs = Math.max(20, Math.round((image.duration || 100000) / 1000));
      image.close();
      frames.push({ canvas, delayMs });
    }
    decoder.close();
    return { width, height, frames };
  }

  function lzwDecode(minCodeSize, data, pixelCount) {
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let nextCode = eoiCode + 1;
    const dict = new Array(4096);

    function resetDict() {
      codeSize = minCodeSize + 1;
      nextCode = eoiCode + 1;
      for (let i = 0; i < clearCode; i++) dict[i] = [i];
      dict[clearCode] = null;
      dict[eoiCode] = null;
    }
    resetDict();

    let bitPos = 0;
    const totalBits = data.length * 8;
    function readCode() {
      if (bitPos + codeSize > totalBits) return eoiCode;
      let code = 0;
      for (let i = 0; i < codeSize; i++) {
        const byteIdx = (bitPos + i) >> 3;
        const bitIdx = (bitPos + i) & 7;
        if ((data[byteIdx] >> bitIdx) & 1) code |= 1 << i;
      }
      bitPos += codeSize;
      return code;
    }

    const out = new Uint8Array(pixelCount);
    let outPos = 0;
    let prev = null;

    while (outPos < pixelCount) {
      const code = readCode();
      if (code === eoiCode) break;
      if (code === clearCode) {
        resetDict();
        prev = null;
        continue;
      }
      let entry;
      if (code < nextCode && dict[code]) {
        entry = dict[code];
      } else if (code === nextCode && prev) {
        entry = prev.concat(prev[0]);
      } else {
        break;
      }
      for (let i = 0; i < entry.length && outPos < pixelCount; i++) {
        out[outPos++] = entry[i];
      }
      if (prev && nextCode < 4096) {
        dict[nextCode++] = prev.concat(entry[0]);
        if (nextCode === 1 << codeSize && codeSize < 12) codeSize++;
      }
      prev = entry;
    }
    return out;
  }

  function decodePureJS(buffer) {
    const bytes = new Uint8Array(buffer);
    let pos = 0;
    const readU16 = () => {
      const v = bytes[pos] | (bytes[pos + 1] << 8);
      pos += 2;
      return v;
    };
    const readSubBlocks = () => {
      const chunks = [];
      let total = 0;
      while (pos < bytes.length) {
        const len = bytes[pos++];
        if (len === 0) break;
        chunks.push(bytes.subarray(pos, pos + len));
        total += len;
        pos += len;
      }
      const res = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) {
        res.set(c, off);
        off += c.length;
      }
      return res;
    };

    const sig = String.fromCharCode(...bytes.subarray(0, 6));
    if (!sig.startsWith("GIF")) throw new Error("Fichier GIF invalide");
    pos = 6;

    const width = readU16();
    const height = readU16();
    const packed = bytes[pos++];
    const hasGCT = (packed & 0x80) !== 0;
    const gctSize = 1 << ((packed & 0x07) + 1);
    pos += 2; // bgColorIndex, pixelAspectRatio

    let gct = null;
    if (hasGCT) {
      gct = bytes.subarray(pos, pos + gctSize * 3);
      pos += gctSize * 3;
    }

    const compCanvas = document.createElement("canvas");
    compCanvas.width = width;
    compCanvas.height = height;
    const compCtx = compCanvas.getContext("2d", { willReadFrequently: true });
    let prevImageData = null;

    let delayMs = 100;
    let disposal = 0;
    let transparentIndex = -1;
    const frames = [];

    while (pos < bytes.length) {
      const block = bytes[pos++];
      if (block === 0x3b) break; // Trailer
      if (block === 0x21) {
        const label = bytes[pos++];
        if (label === 0xf9) {
          pos++; // block size (4)
          const gcePacked = bytes[pos++];
          disposal = (gcePacked >> 2) & 0x07;
          const hasTrans = (gcePacked & 0x01) !== 0;
          delayMs = Math.max(20, readU16() * 10);
          const tIdx = bytes[pos++];
          transparentIndex = hasTrans ? tIdx : -1;
          pos++; // terminator
        } else {
          readSubBlocks();
        }
      } else if (block === 0x2c) {
        const left = readU16();
        const top = readU16();
        const fw = readU16();
        const fh = readU16();
        const fPacked = bytes[pos++];
        const hasLCT = (fPacked & 0x80) !== 0;
        const interlaced = (fPacked & 0x40) !== 0;
        const lctSize = 1 << ((fPacked & 0x07) + 1);

        let ct = gct;
        if (hasLCT) {
          ct = bytes.subarray(pos, pos + lctSize * 3);
          pos += lctSize * 3;
        }
        const minCodeSize = bytes[pos++];
        const lzwData = readSubBlocks();
        const indices = lzwDecode(minCodeSize, lzwData, fw * fh);

        if (disposal === 3) {
          prevImageData = compCtx.getImageData(0, 0, width, height);
        }

        const patch = compCtx.getImageData(left, top, fw, fh);
        const pd = patch.data;

        const rowOrder = [];
        if (interlaced) {
          for (let r = 0; r < fh; r += 8) rowOrder.push(r);
          for (let r = 4; r < fh; r += 8) rowOrder.push(r);
          for (let r = 2; r < fh; r += 4) rowOrder.push(r);
          for (let r = 1; r < fh; r += 2) rowOrder.push(r);
        } else {
          for (let r = 0; r < fh; r++) rowOrder.push(r);
        }

        for (let srcRow = 0; srcRow < fh; srcRow++) {
          const dstRow = rowOrder[srcRow];
          for (let x = 0; x < fw; x++) {
            const idx = indices[srcRow * fw + x];
            if (idx === transparentIndex) continue;
            const p = (dstRow * fw + x) * 4;
            pd[p] = ct[idx * 3];
            pd[p + 1] = ct[idx * 3 + 1];
            pd[p + 2] = ct[idx * 3 + 2];
            pd[p + 3] = 255;
          }
        }
        compCtx.putImageData(patch, left, top);

        const snap = document.createElement("canvas");
        snap.width = width;
        snap.height = height;
        snap.getContext("2d").drawImage(compCanvas, 0, 0);
        frames.push({ canvas: snap, delayMs });

        if (disposal === 2) {
          compCtx.clearRect(left, top, fw, fh);
        } else if (disposal === 3 && prevImageData) {
          compCtx.putImageData(prevImageData, 0, 0);
        }

        delayMs = 100;
        disposal = 0;
        transparentIndex = -1;
      } else {
        break;
      }
    }
    return { width, height, frames };
  }

  async function decodeGif(arrayBuffer) {
    if (typeof ImageDecoder !== "undefined") {
      try {
        const supported = await ImageDecoder.isTypeSupported("image/gif");
        if (supported) return await decodeWithImageDecoder(arrayBuffer);
      } catch (_) {
        // Fallback to pure-JS decoder
      }
    }
    return decodePureJS(arrayBuffer);
  }

  global.decodeGif = decodeGif;
})(window);
