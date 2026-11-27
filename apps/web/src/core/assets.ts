const cache = new Map<string, Promise<HTMLImageElement>>();

export const assetUrl = (path: string): string => `${import.meta.env.BASE_URL}assets/${path}`;

/** Carrega (com cache) uma imagem de /assets. */
export function loadImage(path: string): Promise<HTMLImageElement> {
  let p = cache.get(path);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Falha ao carregar ${path}`));
      img.src = assetUrl(path);
    });
    cache.set(path, p);
  }
  return p;
}
