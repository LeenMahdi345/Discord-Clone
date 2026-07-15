/** Generates a stable, deterministic default avatar URL for a user who
 * didn't upload one at sign-up (FR-002). Same seed always maps to the same
 * image, so this is safe to call repeatedly without persisting extra state. */
export function defaultAvatarUrl(seed: string): string {
  return `https://api.dicebear.com/7.x/shapes/svg?seed=${encodeURIComponent(seed)}`;
}
