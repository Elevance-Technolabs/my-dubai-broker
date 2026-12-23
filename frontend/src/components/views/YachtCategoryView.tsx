import BrandStrip from "@/components/category/BrandStrip";
import CategoryListings from "@/components/category/CategoryListings";
import PopularSearches from "@/components/category/PopularSearches";
import YachtingEssentials from "@/components/category/yacht/YachtingEssentials";
import SectionWrapper from "@/components/layout/SectionWrapper";
import type { CategoryDict } from "@/types/dictionary";
import type { Listing } from "@/types/listing";

type Props = {
  type: string;
  t: CategoryDict;
  listings: Listing[];
};

const YachtListingView = ({ type, t, listings }: Props) => {
  return (
    <>
      <SectionWrapper>
        <BrandStrip isYachts />
      </SectionWrapper>

      <SectionWrapper>
        <PopularSearches category="yachts" t={t} />
      </SectionWrapper>

      <SectionWrapper bg="bg-bg-light">
        <CategoryListings listings={listings} type={type} />
      </SectionWrapper>

      <SectionWrapper>
        <YachtingEssentials t={t.exploreFurther} />
      </SectionWrapper>
    </>
  );
};

export default YachtListingView;
