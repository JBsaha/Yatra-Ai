"use client";

import Image from "next/image";
import { useState } from "react";
import { Camera } from "lucide-react";
import type { Photo } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Wikimedia serves thumbnails at fixed widths; pick the one that fits the slot. */
export type PhotoWidth = 500 | 960 | 1280;

export function photoAt(photo: Photo, width: PhotoWidth): string {
  return photo.src.replace(/\/\d+px-/, `/${width}px-`);
}

/**
 * A cover photo that fills its (relatively positioned) parent.
 * It fades in once loaded and removes itself if the image can't be fetched,
 * so whatever gradient sits behind it stays as the fallback.
 */
export function CoverPhoto({
  photo,
  alt,
  width = 960,
  priority = false,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  className,
}: {
  photo: Photo;
  alt: string;
  width?: PhotoWidth;
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  if (state === "failed") return null;
  return (
    <Image
      src={photoAt(photo, width)}
      alt={alt}
      fill
      unoptimized
      priority={priority}
      sizes={sizes}
      onLoad={() => setState("ready")}
      onError={() => setState("failed")}
      className={cn(
        "object-cover transition-[opacity,scale] duration-700 ease-out",
        state === "ready" ? "scale-100 opacity-100" : "scale-[1.03] opacity-0",
        className,
      )}
    />
  );
}

/** The attribution the photo's licence asks for, linked to its Commons page. */
export function PhotoCredit({ photo, className }: { photo: Photo; className?: string }) {
  return (
    <a
      href={photo.page}
      target="_blank"
      rel="noopener noreferrer"
      title={`Photo: ${photo.credit}, ${photo.license}, via Wikimedia Commons`}
      className={cn(
        "inline-flex max-w-full items-center gap-1 truncate rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-medium text-white/85 backdrop-blur transition-colors hover:bg-black/55 hover:text-white",
        className,
      )}
    >
      <Camera className="size-3 shrink-0" aria-hidden />
      <span className="truncate">
        {photo.credit} · {photo.license}
      </span>
    </a>
  );
}
