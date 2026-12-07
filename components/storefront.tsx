import BrasilStorefront from "./brasil-storefront";
import type { IntroFont } from "./intro-fonts";
export default function Storefront({ introPreview = false, introFont = "anton" }: { fontVariant?: "atual" | "poppins"; introPreview?: boolean; introFont?: IntroFont }) {
  return <BrasilStorefront introPreview={introPreview} introFont={introFont}/>;
}
