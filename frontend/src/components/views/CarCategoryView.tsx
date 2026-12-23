import BrandStrip from "@/components/category/BrandStrip";
import CategoryListings from "@/components/category/CategoryListings";
import ExploreFurther from "@/components/category/ExploreFurther";
import ServiceFeatures, { CAR_FEATURES } from "@/components/category/ServiceFeatures";
import SectionWrapper from "@/components/layout/SectionWrapper";
import type { Listing } from "@/types/listing";

type Props = {
  type: string;
  listings: Listing[];
};

const CarListingView = ({ type, listings }: Props) => {
  return (
    <>
      <SectionWrapper>
        <BrandStrip />
      </SectionWrapper>

      <SectionWrapper>
        <CategoryListings listings={listings} type={type} />
      </SectionWrapper>

      <SectionWrapper bg="bg-bg-light">
        <ServiceFeatures features={CAR_FEATURES} />
      </SectionWrapper>

      <SectionWrapper>
        <ExploreFurther type={type} />
      </SectionWrapper>
    </>
  );
};

export default CarListingView;
