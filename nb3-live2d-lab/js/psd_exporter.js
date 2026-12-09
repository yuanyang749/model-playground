/**
 * Pure client-side 8-bit RGBA Adobe PSD writer with PackBits (RLE) compression.
 * Produces standard multi-layer .psd files directly importable into Photoshop, Photopea, and Live2D Cubism.
 */

function packBitsRow(src, offset, len) {
  const out = [];
  let i = 0;
  while (i < len) {
    const val = src[offset + i];
    // Count identical run
    let run = 1;
    while (i + run < len && run < 128 && src[offset + i + run] === val) {
      run++;
    }
    if (run >= 3) {
      out.push((257 - run) & 0xff, val);
      i += run;
    } else {
      const start = i;
      i += run;
      while (i < len && i - start < 128) {
        const nextVal = src[offset + i];
        let nextRun = 1;
        while (i + nextRun < len && nextRun < 3 && src[offset + i + nextRun] === nextVal) {
          nextRun++;
        }
        if (nextRun >= 3) break;
        i++;
      }
      const litLen = i - start;
      out.push(litLen - 1);
      for (let k = 0; k < litLen; k++) {
        out.push(src[offset + start + k]);
      }
    }
  }
  return out;
}

function encodeChannelRLE(plane, w, h) {
  const rowLens = new Uint16Array(h);
  const rows = new Array(h);
  let totalData = 0;
  for (let y = 0; y < h; y++) {
    const r = packBitsRow(plane, y * w, w);
    rowLens[y] = r.length;
    rows[y] = r;
    totalData += r.length;
  }
  // 2 bytes compression(=1) + 2*h bytes row lengths + compressed data
  const buf = new Uint8Array(2 + h * 2 + totalData);
  const dv = new DataView(buf.buffer);
  dv.setUint16(0, 1, false);
  let pos = 2;
  for (let y = 0; y < h; y++) {
    dv.setUint16(pos, rowLens[y], false);
    pos += 2;
  }
  for (let y = 0; y < h; y++) {
    buf.set(rows[y], pos);
    pos += rows[y].length;
  }
  return buf;
}

function concatUint8(chunks) {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

function u16(v) {
  const b = new Uint8Array(2);
  new DataView(b.buffer).setUint16(0, v, false);
  return b;
}

function i16(v) {
  const b = new Uint8Array(2);
  new DataView(b.buffer).setInt16(0, v, false);
  return b;
}

function u32(v) {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, v, false);
  return b;
}

function i32(v) {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setInt32(0, v, false);
  return b;
}

function asciiBytes(str) {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    out[i] = c < 128 ? c : 0x5f;
  }
  return out;
}

function extractImagePlanes(img, w, h, canvas, ctx) {
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const n = w * h;
  const r = new Uint8Array(n);
  const g = new Uint8Array(n);
  const b = new Uint8Array(n);
  const a = new Uint8Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    r[i] = data[p];
    g[i] = data[p + 1];
    b[i] = data[p + 2];
    a[i] = data[p + 3];
  }
  return { r, g, b, a };
}

/**
 * Build a multi-layer .psd Blob from bottom-to-top layers: [{ name, img, visible }]
 */
export function buildLayeredPsdBlob(layers, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  // 1. File Header (26 bytes)
  const header = concatUint8([
    asciiBytes("8BPS"),
    u16(1),
    new Uint8Array(6),
    u16(4), // 4 channels: R, G, B, A
    u32(height),
    u32(width),
    u16(8), // 8 bits/channel
    u16(3), // RGB color mode
  ]);

  const colorMode = u32(0);
  const imageResources = u32(0);

  // 2. Layer records & compressed channel data
  const recordChunks = [];
  const channelChunks = [];

  for (const layer of layers) {
    const { r, g, b, a } = extractImagePlanes(layer.img, width, height, canvas, ctx);
    const encA = encodeChannelRLE(a, width, height);
    const encR = encodeChannelRLE(r, width, height);
    const encG = encodeChannelRLE(g, width, height);
    const encB = encodeChannelRLE(b, width, height);

    const encChannels = [
      [-1, encA],
      [0, encR],
      [1, encG],
      [2, encB],
    ];

    const nameBytes = asciiBytes((layer.name || "Layer").slice(0, 250));
    const padLen = (4 - ((1 + nameBytes.length) % 4)) % 4;
    const pascal = concatUint8([new Uint8Array([nameBytes.length]), nameBytes, new Uint8Array(padLen)]);
    const extraData = concatUint8([u32(0), u32(0), pascal]);

    const flags = layer.visible === false ? 0x02 : 0x00; // bit 1 = hidden in PSD spec
    const recParts = [
      i32(0), i32(0), i32(height), i32(width),
      u16(4),
    ];
    for (const [cid, blob] of encChannels) {
      recParts.push(i16(cid), u32(blob.length));
      channelChunks.push(blob);
    }
    recParts.push(
      asciiBytes("8BIM"),
      asciiBytes("norm"),
      new Uint8Array([255, 0, flags, 0]),
      u32(extraData.length),
      extraData
    );
    recordChunks.push(concatUint8(recParts));
  }

  let layerInfoBody = concatUint8([i16(layers.length), ...recordChunks, ...channelChunks]);
  if (layerInfoBody.length % 2 === 1) {
    layerInfoBody = concatUint8([layerInfoBody, new Uint8Array([0])]);
  }
  const layerInfo = concatUint8([u32(layerInfoBody.length), layerInfoBody]);
  const globalMask = u32(0);
  const layerAndMaskBody = concatUint8([layerInfo, globalMask]);
  const layerAndMask = concatUint8([u32(layerAndMaskBody.length), layerAndMaskBody]);

  // 3. Merged composite preview image (PackBits RLE)
  ctx.clearRect(0, 0, width, height);
  for (const layer of layers) {
    if (layer.visible !== false) {
      ctx.drawImage(layer.img, 0, 0, width, height);
    }
  }
  const mData = ctx.getImageData(0, 0, width, height).data;
  const n = width * height;
  const mr = new Uint8Array(n);
  const mg = new Uint8Array(n);
  const mb = new Uint8Array(n);
  const ma = new Uint8Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    mr[i] = mData[p];
    mg[i] = mData[p + 1];
    mb[i] = mData[p + 2];
    ma[i] = mData[p + 3];
  }

  const mRowLens = new Uint8Array(4 * height * 2);
  const mDv = new DataView(mRowLens.buffer);
  const mPayloads = [];
  let rowIdx = 0;
  for (const plane of [mr, mg, mb, ma]) {
    for (let y = 0; y < height; y++) {
      const r = packBitsRow(plane, y * width, width);
      mDv.setUint16(rowIdx * 2, r.length, false);
      mPayloads.push(new Uint8Array(r));
      rowIdx++;
    }
  }
  const mergedImage = concatUint8([u16(1), mRowLens, ...mPayloads]);

  return new Blob([header, colorMode, imageResources, layerAndMask, mergedImage], {
    type: "image/vnd.adobe.photoshop",
  });
}
