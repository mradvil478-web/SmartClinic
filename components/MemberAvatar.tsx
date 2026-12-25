"use client";

/* The portrait of a member of staff. A member carries a photo once the clinic has uploaded one from
   its own machine; until then the circle holds their initials, the way the app has always drawn it. */
import { initials } from "@/lib/format";
import type { Member } from "@/lib/mock-data";

export function MemberAvatar({
  member,
  size = 28,
  className = "",
}: {
  member: Member;
  size?: number;
  className?: string;
}) {
  if (member.photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={member.photo}
        alt={`Photo de ${member.name}`}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`shrink-0 rounded-full object-cover ring-inset ring-1 ring-[#e4e9f0] ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
      className={`flex shrink-0 items-center justify-center rounded-full bg-white font-text font-semibold leading-none text-[#232c44] ring-inset ring-1 ring-[#e4e9f0] ${className}`}
    >
      {initials(member.name)}
    </span>
  );
}

/** The largest file the picker will take — a portrait, not a scan. */
export const PHOTO_LIMIT = 8 * 1024 * 1024;

/**
 * A photo off the clinic's own machine, squared and shrunk to a portrait before it is kept in the
 * state: 256 px is more than the app draws it at, and a data URL that size stays off the heap the
 * list has to paint.
 */
export async function readPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = 256;
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no canvas");
  /* cover: the shorter edge fills the circle, the middle of the picture is kept */
  const scale = side / Math.min(bitmap.width, bitmap.height);
  const width = bitmap.width * scale;
  const height = bitmap.height * scale;
  context.drawImage(
    bitmap,
    (side - width) / 2,
    (side - height) / 2,
    width,
    height,
  );
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}
