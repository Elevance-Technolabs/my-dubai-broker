import type { HomeDict } from "@/types/dictionary";
import SectionHeading from "../ui/SectionHeading";

const logos = [
  { src: "/images/brands/logo1.svg", alt: "Brand 1" },
  { src: "/images/brands/logo2.svg", alt: "Brand 2" },
  { src: "/images/brands/logo3.svg", alt: "Brand 3" },
  { src: "/images/brands/logo4.svg", alt: "Brand 4" },
];

type TrustedBrandsProps = {
  t: HomeDict;
};

const TrustedBrands = ({ t }: TrustedBrandsProps) => {
  return (
    <section className="py-15">
      <div className="mb-12">
        <SectionHeading
          title={
            <>
              <span className="font-bold">{t.trustedBrands.heading.bold}</span>{" "}
              <span className="font-light">{t.trustedBrands.heading.light}</span>
            </>
          }
          align="left"
        />
      </div>

      <div className="relative w-full overflow-hidden">
        <div className="flex w-max animate-marquee gap-16 items-center opacity-60 grayscale hover:grayscale-0 transition-all duration-500 hover:pause">
          {/* Tripling the list to ensure smooth infinite scroll */}
          {["first", "second", "third"].map((copy) => (
            <div key={copy} className="flex gap-16 items-center">
              {logos.map((logo) => (
                <div key={logo.src} className="h-12 md:h-15">
                  <img loading="lazy" decoding="async" src={logo.src} alt={logo.alt} className="h-full w-auto" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TrustedBrands;
