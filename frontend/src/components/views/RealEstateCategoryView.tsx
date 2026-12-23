import BrandStrip from "@/components/category/BrandStrip";
import CategoryListings from "@/components/category/CategoryListings";
import ExploreFurther from "@/components/category/ExploreFurther";
import ServiceFeatures, { PROPERTY_FEATURES } from "@/components/category/ServiceFeatures";
import SectionWrapper from "@/components/layout/SectionWrapper";
import type { Listing } from "@/types/listing";

type Props = {
  type: string;
  listings: Listing[];
};

const RealEstateListingView = ({ type, listings }: Props) => {
  return (
    <>
      {type !== "collectibles" && (
        <SectionWrapper>
          <BrandStrip />
        </SectionWrapper>
      )}

      <SectionWrapper bg="bg-bg-light">
        <CategoryListings listings={listings} type={type} />
      </SectionWrapper>

      <SectionWrapper>
        <ServiceFeatures features={PROPERTY_FEATURES} className="border-t border-slate-200" />
      </SectionWrapper>

      <SectionWrapper>
        <ExploreFurther type={type} />
      </SectionWrapper>
    </>
  );
};

export default RealEstateListingView;
