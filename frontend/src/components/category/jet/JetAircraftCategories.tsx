import type { CategoryDict } from "@/types/dictionary";
import CategoryLinks from "../CategoryLinks";

const JetAircraftCategories = ({ t }: { t: CategoryDict["aircraftCategories"] }) => (
  <CategoryLinks
    category="private-jets"
    heading={
      <>
        <span className="font-semibold text-3xl font-serif">{t.titleBold}</span>{" "}
        <span className="font-light text-3xl font-serif">{t.titleLight}</span>
      </>
    }
    columns={[
      { title: t.privateJets, items: ["Light Jets", "Midsize Jets", "Super Midsize Jets", "Ultra Long Range"] },
      {
        title: t.missionProfiles,
        items: ["Intercontinental Range", "Short-Haul Business", "Executive Shuttle", "Owner-Operated Aircraft"],
      },
      { title: t.aircraftType, items: ["Fixed Wing Jets", "Turboprops", "VIP Configurations"] },
    ]}
    gridClassName="md:grid-cols-3"
    titleClassName="text-[11px] text-black mb-6 pb-4 border-b border-[#F0F0F0]"
    linkClassName="text-[#666666] text-sm antialiased"
  />
);

export default JetAircraftCategories;
