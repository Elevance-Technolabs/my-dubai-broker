import BrandStrip from "@/components/category/BrandStrip";
import CategoryListings from "@/components/category/CategoryListings";
import ExploreFurther from "@/components/category/ExploreFurther";
import ServiceFeatures, { CAR_FEATURES } from "@/components/category/ServiceFeatures";
import SectionWrapper from "@/components/layout/SectionWrapper";
import type { Category } from "@/data/categories";
import type { Listing } from "@/types/listing";

type Props = {
  category: Category;
  listings: Listing[];
};

const CarListingView = ({ category, listings }: Props) => {
  return (
    <>
      <SectionWrapper>
        <BrandStrip />
      </SectionWrapper>

      <SectionWrapper>
        <CategoryListings listings={listings} category={category} />
      </SectionWrapper>

      <SectionWrapper bg="bg-bg-light">
        <ServiceFeatures features={CAR_FEATURES} />
      </SectionWrapper>

      <SectionWrapper>
        <ExploreFurther category={category} />
      </SectionWrapper>
    </>
  );
};

export default CarListingView;
