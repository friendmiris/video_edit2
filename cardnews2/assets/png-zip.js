/* PNG data is already compressed. Store it directly in a standard ZIP. */
async function makePngZip(pngs) {
  const crcTable = Uint32Array.from({length: 256}, (_, value) => {
    for (let bit = 0; bit < 8; bit++) {
      value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    }
    return value;
  });
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  let directorySize = 0;
  const date = new Date();
  const zipDate = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const zipTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);

  for (const [index, png] of pngs.entries()) {
    const name = encoder.encode('card-' + String(index + 1).padStart(2, '0') + '.png');
    const bytes = new Uint8Array(await png.arrayBuffer());
    let crc = 0xffffffff;
    for (const value of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ value) & 255];
    crc ^= 0xffffffff;

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(10, zipTime, true);
    local.setUint16(12, zipDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, name.length, true);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer).set(new Uint8Array(local.buffer, 4, 24), 6);
    central.setUint32(42, offset, true);
    localParts.push(local.buffer, name, bytes);
    centralParts.push(central.buffer, name);
    offset += local.byteLength + name.length + bytes.length;
    directorySize += central.byteLength + name.length;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, pngs.length, true);
  end.setUint16(10, pngs.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...localParts, ...centralParts, end.buffer], {type: 'application/zip'});
}
