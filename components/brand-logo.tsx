import "@/app/brand.css";
type BrandLogoProps = { variant?: "full" | "icon"; className?: string; decorative?: boolean; eager?: boolean; priority?: boolean };
export function BrandLogo({ variant = "full", className = "", decorative = false, eager = false, priority = false }: BrandLogoProps) {
  return <img className={`point-logo point-logo--${variant} brasil-logo ${className}`} src="/brasil-burguer/logo-limpa-v2.svg" alt={decorative ? "" : "Brasil Burguer"} width={1260} height={835} loading={eager || priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : undefined}/>;
}
