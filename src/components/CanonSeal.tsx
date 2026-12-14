interface CanonSealProps {
  size?: number;
  className?: string;
}

/**
 * Geometric Canon seal inspired by an architectural rule, boundary frame, and verification plumb.
 */
export function CanonSeal({ size = 24, className = '' }: CanonSealProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="3"
        y="3"
        width="26"
        height="26"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeOpacity="0.9"
      />
      <path
        d="M20.5 9.5H12.5C10.8431 9.5 9.5 10.8431 9.5 12.5V19.5C9.5 21.1569 10.8431 22.5 12.5 22.5H20.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
      />
      <path
        d="M15 16H22.5"
        stroke="#D49B35"
        strokeWidth="2"
        strokeLinecap="square"
      />
      <rect x="21" y="14.5" width="3" height="3" fill="#D49B35" />
    </svg>
  );
}
