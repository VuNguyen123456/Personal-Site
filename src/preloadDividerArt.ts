const artUrls = import.meta.glob<string>("./dividers/css/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

/** Held for the life of the page so the browser keeps the art in memory. */
const images: HTMLImageElement[] = [];

/** Fetch every palette's divider art in the background, before a palette can be picked. */
export function preloadDividerArt(): void {
  if (images.length > 0) return;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const urls = Object.entries(artUrls)
    .filter(([file]) => reducedMotion || !file.endsWith("-static.svg"))
    .map(([, url]) => url);

  for (const url of [...urls, "/dividers/eevee-run.gif"]) {
    const image = new Image();
    image.src = url;
    images.push(image);
  }
}
