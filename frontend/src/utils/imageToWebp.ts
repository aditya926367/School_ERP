export function canvasToWebp(canvas: HTMLCanvasElement, maxBytes: number): string {
  for (const quality of [0.86, 0.76, 0.66, 0.56]) {
    const url = canvas.toDataURL("image/webp", quality);
    const prefix = "data:image/webp;base64,";
    if (!url.startsWith(prefix)) {
      throw new Error("Unable to create WebP. Try a smaller image or another browser.");
    }
    const padding = url.endsWith("==") ? 2 : url.endsWith("=") ? 1 : 0;
    if ((url.length - prefix.length) * 0.75 - padding <= maxBytes) return url;
  }
  throw new Error("Image exceeds the size limit after compression. Choose a smaller image.");
}

export async function imageToWebp(file: File, maxBytes: number, maxEdge: number) {
  const image = new Image();
  const source = URL.createObjectURL(file);
  try {
    image.src = source;
    await image.decode().catch(() => {
      throw new Error("This browser cannot open the image. Try another format or check that the file is valid.");
    });
    const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot process images.");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvasToWebp(canvas, maxBytes);
  } finally {
    URL.revokeObjectURL(source);
  }
}
