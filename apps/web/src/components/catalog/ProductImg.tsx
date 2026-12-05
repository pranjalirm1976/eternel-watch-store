/**
 * A plain <img>: admins may paste links from any website, which next/image would need
 * listed one by one in next.config.
 */
export function ProductImg({ src, alt }: { src: string | null; alt: string }) {
  return (
    <div className="aspect-[3/4] w-full overflow-hidden rounded-lg bg-black/5 dark:bg-white/10">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full items-center justify-center text-sm opacity-50">No photo</span>
      )}
    </div>
  );
}
