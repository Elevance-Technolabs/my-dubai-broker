import type { CategoryDict } from "@/types/dictionary";
import CategoryLinks from "../CategoryLinks";

const YACHT_TYPES = ["Superyachts", "Explorer Yachts", "Motor Yachts", "Custom Builds"];

const YachtingEssentials = ({ t }: { t: CategoryDict["exploreFurther"] }) => (
  <CategoryLinks
    category="yachts"
    heading={<span className="font-light text-3xl font-serif">{t.title}</span>}
    noDivider
    columns={[
      { title: "POPULAR BRANDS", items: ["Sunseeker", "Azimut", "Benetti", "Riva", "Custom Yachts"] },
      { title: "YACHT TYPES", items: YACHT_TYPES },
      { title: "YACHT CATEGORIES", items: YACHT_TYPES },
      {
        title: "BUILD LOCATION",
        items: ["Italy-built Yachts", "Netherlands-built Superyachts", "German Engineering"],
      },
    ]}
    gridClassName="sm:grid-cols-2 md:grid-cols-4"
  />
);

export default YachtingEssentials;
