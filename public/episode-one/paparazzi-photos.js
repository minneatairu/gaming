// JPEGs are already compressed. Store them directly in a ZIP archive.
export async function createPhotoZip(photos) {
  const files = [];
  const directory = [];
  const encoder = new TextEncoder();
  let offset = 0;
  let directorySize = 0;
  for (const [index, photo] of photos.entries()) {
    const name = encoder.encode(`idia-${String(index + 1).padStart(2, '0')}.jpg`);
    const bytes = new Uint8Array(await photo.arrayBuffer());
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }

    const file = new DataView(new ArrayBuffer(30));
    file.setUint32(0, 0x04034b50, true);
    file.setUint16(4, 20, true);
    file.setUint16(12, 33, true); // 1980-01-01, the earliest DOS date.
    file.setUint32(14, ~crc, true);
    file.setUint32(18, bytes.length, true);
    file.setUint32(22, bytes.length, true);
    file.setUint16(26, name.length, true);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    new Uint8Array(entry.buffer, 6, 24).set(new Uint8Array(file.buffer, 4, 24));
    entry.setUint32(42, offset, true);
    files.push(file.buffer, name, bytes);
    directory.push(entry.buffer, name);
    offset += file.byteLength + name.length + bytes.length;
    directorySize += entry.byteLength + name.length;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, photos.length, true);
  end.setUint16(10, photos.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...files, ...directory, end.buffer], { type: 'application/zip' });
}

export function createPaparazziPhotos({ canvas, prompt, download, status }) {
  const pendingWide = [];
  const pendingCloseUps = [];
  let shots = [];
  let photoCount = 0;
  let archiveUrl = null;
  let revision = 0;

  function clear() {
    revision++;
    pendingWide.splice(0).forEach(resolve => resolve(null));
    pendingCloseUps.splice(0).forEach(resolve => resolve(null));
    shots = [];
    photoCount = 0;
    if (archiveUrl) URL.revokeObjectURL(archiveUrl);
    archiveUrl = null;
    download.removeAttribute('href');
    download.hidden = true;
    prompt.hidden = true;
  }

  function captureRequests(requests) {
    if (!requests.length) return;
    const resolve = photo => requests.forEach(complete => complete(photo));
    try {
      canvas.toBlob(resolve, 'image/jpeg', 0.88);
    } catch (error) {
      console.warn('Could not capture Idia’s photo:', error);
      resolve(null);
    }
  }

  return {
    clear,
    queueShot() {
      revision++;
      download.hidden = true;
      const currentShots = shots;
      const pending = shots.length % 2 === 0 ? pendingWide : pendingCloseUps;
      shots.push(new Promise(resolve => pending.push(resolve)).then(photo => {
        if (photo && shots === currentShots) {
          photoCount++;
          status.textContent = `${photoCount} paparazzi pics`;
          prompt.hidden = false;
        }
        return photo;
      }));
    },
    captureCloseUps(renderCloseUp) {
      if (pendingCloseUps.length && renderCloseUp()) captureRequests(pendingCloseUps.splice(0));
    },
    captureFrame() {
      if (!pendingWide.length && !pendingCloseUps.length) return;
      // Use the wide view if the model is unavailable for a queued close-up.
      captureRequests([...pendingWide.splice(0), ...pendingCloseUps.splice(0)]);
    },
    async finish() {
      const current = ++revision;
      const photos = (await Promise.all(shots)).filter(Boolean);
      if (current !== revision || !photos.length) return;
      try {
        const zip = await createPhotoZip(photos);
        if (current !== revision) return;
        if (archiveUrl) URL.revokeObjectURL(archiveUrl);
        archiveUrl = URL.createObjectURL(zip);
        download.href = archiveUrl;
        download.hidden = false;
      } catch (error) {
        console.warn('Could not bundle Idia’s photos:', error);
      }
    },
  };
}
