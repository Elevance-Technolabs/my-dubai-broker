import CategoryListings from "@/components/category/CategoryListings";
import CuratorsNote from "@/components/category/jet/CuratorsNote";
import JetAircraftCategories from "@/components/category/jet/JetAircraftCategories";
import JetEssentials from "@/components/category/jet/JetEssentials";
import JetManufacturers from "@/components/category/jet/JetManufacturers";
import SectionWrapper from "@/components/layout/SectionWrapper";
import type { Category } from "@/data/categories";
import type { CategoryDict } from "@/types/dictionary";
import type { Listing } from "@/types/listing";

type Props = {
  category: Category;
  t: CategoryDict;
  listings: Listing[];
};

const JetListingView = ({ category, t, listings }: Props) => {
  return (
    <>
      <SectionWrapper>
        <CategoryListings listings={listings} category={category} />
      </SectionWrapper>

      <SectionWrapper>
        <JetAircraftCategories t={t.aircraftCategories} />
      </SectionWrapper>

      <SectionWrapper bg="bg-bg-light">
        <CuratorsNote t={t.curatorsNote} />
      </SectionWrapper>

      <SectionWrapper>
        <JetManufacturers t={t.manufacturers} />
      </SectionWrapper>

      <SectionWrapper>
        <JetEssentials t={t.exploreFurther} />
      </SectionWrapper>
    </>
  );
};

export default JetListingView;
