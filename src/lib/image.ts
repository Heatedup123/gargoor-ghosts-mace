/** Read a picked photo and shrink it so it is quick to check and small enough to keep on the phone. */
export function fileToDataUrl(file: File, max = 640, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please choose a photo."));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as a photo."));
    };
    img.src = url;
  });
}

/** Device position, or a point off Mirfa when location is off or unavailable. */
export function getPosition(allow: boolean): Promise<{ lat: number; lng: number; real: boolean }> {
  const mock = { lat: +(24.19 + (Math.random() - 0.5) * 0.08).toFixed(4), lng: +(53.46 + (Math.random() - 0.5) * 0.1).toFixed(4), real: false };
  return new Promise((resolve) => {
    if (!allow || typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(mock);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: +p.coords.latitude.toFixed(4), lng: +p.coords.longitude.toFixed(4), real: true }),
      () => resolve(mock),
      { timeout: 4000, maximumAge: 60_000 },
    );
  });
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
