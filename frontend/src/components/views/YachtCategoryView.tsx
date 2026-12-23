import BrandStrip from "@/components/category/BrandStrip";
import CategoryListings from "@/components/category/CategoryListings";
import PopularSearches from "@/components/category/PopularSearches";
import YachtingEssentials from "@/components/category/yacht/YachtingEssentials";
import SectionWrapper from "@/components/layout/SectionWrapper";
import type { Category } from "@/data/categories";
import type { CategoryDict } from "@/types/dictionary";
import type { Listing } from "@/types/listing";

type Props = {
  category: Category;
  t: CategoryDict;
  listings: Listing[];
};

const YachtListingView = ({ category, t, listings }: Props) => {
  return (
    <>
      <SectionWrapper>
        <BrandStrip isYachts />
      </SectionWrapper>

      <SectionWrapper>
        <PopularSearches category="yachts" t={t} />
      </SectionWrapper>

      <SectionWrapper bg="bg-bg-light">
        <CategoryListings listings={listings} category={category} />
      </SectionWrapper>

      <SectionWrapper>
        <YachtingEssentials t={t.exploreFurther} />
      </SectionWrapper>
    </>
  );
};

export default YachtListingView;
