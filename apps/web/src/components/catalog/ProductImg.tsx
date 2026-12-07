/**
 * A plain <img>: admins may paste links from any website, which next/image would need
 * listed one by one in next.config.
 */
export function ProductImg({
  src,
  hoverSrc,
  alt,
}: {
  src: string | null;
  /** Shown instead while pointing at (or focusing) the surrounding "group". */
  hoverSrc?: string | null;
  alt: string;
}) {
  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-black/5 dark:bg-white/10">
      {src ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" />
          {hoverSrc && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={hoverSrc}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
            />
          )}
        </>
      ) : (
        <span className="flex h-full items-center justify-center text-sm opacity-50">No photo</span>
      )}
    </div>
  );
}
