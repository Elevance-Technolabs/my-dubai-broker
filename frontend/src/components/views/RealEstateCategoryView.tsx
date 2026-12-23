import BrandStrip from "@/components/category/BrandStrip";
import CategoryListings from "@/components/category/CategoryListings";
import ExploreFurther from "@/components/category/ExploreFurther";
import ServiceFeatures, { PROPERTY_FEATURES } from "@/components/category/ServiceFeatures";
import SectionWrapper from "@/components/layout/SectionWrapper";
import type { Category } from "@/data/categories";
import type { Listing } from "@/types/listing";

type Props = {
  category: Category;
  listings: Listing[];
};

const RealEstateListingView = ({ category, listings }: Props) => {
  return (
    <>
      {category.slug !== "collectibles" && (
        <SectionWrapper>
          <BrandStrip />
        </SectionWrapper>
      )}

      <SectionWrapper bg="bg-bg-light">
        <CategoryListings listings={listings} category={category} />
      </SectionWrapper>

      <SectionWrapper>
        <ServiceFeatures features={PROPERTY_FEATURES} className="border-t border-slate-200" />
      </SectionWrapper>

      <SectionWrapper>
        <ExploreFurther category={category} />
      </SectionWrapper>
    </>
  );
};

export default RealEstateListingView;
