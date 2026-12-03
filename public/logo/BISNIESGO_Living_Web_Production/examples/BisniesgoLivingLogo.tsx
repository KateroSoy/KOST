import Image from "next/image";

type Variant = "horizontal" | "stacked" | "mark" | "wordmark";
type Tone = "default" | "reversed";

export function BisniesgoLivingLogo({
  variant = "horizontal",
  tone = "default",
  width = 290,
  priority = false,
  className = "",
}: {
  variant?: Variant;
  tone?: Tone;
  width?: number;
  priority?: boolean;
  className?: string;
}) {
  const reversed = tone === "reversed";
  const src =
    variant === "horizontal"
      ? `/brand/logo-horizontal${reversed ? "-reversed" : ""}.webp`
      : variant === "mark"
      ? `/brand/logo-mark${reversed ? "-reversed" : ""}.webp`
      : variant === "stacked"
      ? "/brand/logo-stacked.webp"
      : "/brand/logo-wordmark.webp";

  return (
    <Image
      src={src}
      alt="BISNIESGO Living"
      width={width}
      height={Math.round(width * 0.36)}
      priority={priority}
      className={className}
      style={{ width, height: "auto" }}
    />
  );
}
