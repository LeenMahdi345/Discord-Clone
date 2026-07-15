interface PresenceDotProps {
  online: boolean;
  size?: number;
  className?: string;
}

/** Small colored dot indicating online/offline status (FR-003, FR-008). */
export function PresenceDot({ online, size = 10, className = "" }: PresenceDotProps) {
  return (
    <span
      role="img"
      aria-label={online ? "Online" : "Offline"}
      className={`rounded-full border-2 border-white ${online ? "bg-green-500" : "bg-gray-400"} ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
