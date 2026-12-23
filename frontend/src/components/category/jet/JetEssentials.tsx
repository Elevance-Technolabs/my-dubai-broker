import type { CategoryDict } from "@/types/dictionary";
import CategoryLinks from "../CategoryLinks";

const JetEssentials = ({ t }: { t: CategoryDict["exploreFurther"] }) => {
  const [first, second] = t.title.split(" ");
  return (
    <CategoryLinks
      category="private-jets"
      heading={
        <>
          <span className="text-3xl font-serif font-semibold">{first}</span>{" "}
          <span className="text-3xl font-serif font-light">{second}</span>
        </>
      }
      columns={[
        {
          title: t.manufacturers,
          items: ["Gulfstream Jets for Sale", "Bombardier Global Series", "Dassault Falcon Aircraft"],
        },
        {
          title: t.jetCategories,
          items: ["Ultra Long-Range Jets", "Business Jets for Sale", "Private Jets for Owners"],
        },
        {
          title: t.acquisitionType,
          items: ["Pre-Owned Aircraft", "Low-Hour Jets", "Off-Market Opportunities"],
        },
      ]}
    />
  );
};

export default JetEssentials;
