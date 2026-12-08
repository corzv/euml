// El logo de eUML (la retícula del favicon), con los colores del tema.
export const Logo = ({ size = 26 }: { size?: number }) => (
  <svg className="logo" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
    <rect width="48" height="48" rx="12" fill="var(--ink)" />
    <g fill="none" stroke="var(--sheet)" strokeWidth="2.4" strokeLinejoin="round">
      <rect x="10" y="10" width="12" height="12" rx="3.4" /><rect x="26" y="10" width="12" height="12" rx="3.4" /><rect x="10" y="26" width="12" height="12" rx="3.4" />
    </g>
    <circle cx="32" cy="32" r="6.4" fill="var(--sheet)" />
  </svg>
);
