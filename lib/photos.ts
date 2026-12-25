/** Photo names used by the mock UI. `badge` is the brand mark, not a photo. */
export type PhotoName =
  | "badge"
  | "doctor"
  | "you"
  | "avatar-george"
  | "avatar-edward"
  | "avatar-alexander"
  | "avatar-olivia"
  | "avatar-sophie";

export type PhotoResolver = (name: PhotoName) => string;

const STATIC = new Set<PhotoName>(["badge"]);

/**
 * The stand-in photos live in `public/assets`, the crops of the reference screenshot used while
 * measuring in `public/assets/ref`. `?photos=reference` switches to the latter.
 */
export function makePhotos(useReference: boolean): PhotoResolver {
  return (name) => {
    if (STATIC.has(name)) return `/assets/${name}.png`;
    return useReference ? `/assets/ref/${name}.png` : `/assets/${name}.jpg`;
  };
}
