import type { OneStoryCoverAspect } from "@/lib/one-story/storage-paths";

type Props = {
  src: string;
  alt: string;
  aspect?: OneStoryCoverAspect;
  variant?: "hero" | "landing";
};

export function OneStoryCover({
  src,
  alt,
  aspect = "auto",
  variant = "hero",
}: Props) {
  const className = [
    variant === "hero" ? "os-part-hero-cover" : "os-part-cover",
    aspect === "square" ? "is-square" : "",
    aspect === "portrait" ? "is-portrait" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      sizes={
        variant === "hero"
          ? "(max-width: 768px) 100vw, 44rem"
          : "(max-width: 768px) 100vw, 36rem"
      }
    />
  );
}
