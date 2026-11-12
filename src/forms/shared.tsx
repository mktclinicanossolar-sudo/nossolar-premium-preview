import logoUrl from "../assets/images/brand_logo.png";

export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <img
      src={logoUrl}
      alt="Clínica Comportamental Nosso Lar"
      width={303}
      height={62}
      className={`nl-logo ${className}`}
      decoding="async"
    />
  );
}

export function BrandDots() {
  return (
    <span className="nl-dots" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

/** Curvas usadas nas transições: molas firmes, sem quique exagerado. */
export const spring = {
  type: "spring",
  stiffness: 420,
  damping: 36,
  mass: 0.9,
} as const;
export const softSpring = {
  type: "spring",
  stiffness: 260,
  damping: 30,
} as const;
export const easeOut = [0.16, 1, 0.3, 1] as const;

export function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export const storage = {
  get<T>(key: string): T | null {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },
  set(key: string, value: unknown) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* armazenamento indisponível: segue sem rascunho */
    }
  },
  remove(key: string) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};
