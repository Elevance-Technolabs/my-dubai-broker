import type { CategoryDict } from "@/types/dictionary";

const JetManufacturers = ({ t: { title, ...manufacturers } }: { t: CategoryDict["manufacturers"] }) => {
  return (
    <section className="py-12 bg-white text-center">
      <div className="mb-10">
        <h2 className="text-3xl font-serif text-black relative inline-block border-b-2 border-gold pb-2">{title}</h2>
      </div>

      <div className="flex flex-wrap justify-center items-center gap-x-12 gap-y-6">
        {Object.values(manufacturers).map((name) => (
          <span
            key={name}
            className="text-[#B5B5B5] font-serif text-xl md:text-2xl font-light hover:text-black transition-colors duration-300 cursor-default antialiased"
          >
            {name}
          </span>
        ))}
      </div>
    </section>
  );
};

export default JetManufacturers;
