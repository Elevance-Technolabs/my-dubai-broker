import type { CategoryDict } from "@/types/dictionary";

const CuratorsNote = ({ t }: { t: CategoryDict["curatorsNote"] }) => (
  <section className="py-20 text-center">
    <h2 className="text-2xl font-serif font-light text-black mb-12">{t.title}</h2>
    <div className="max-w-4xl mx-auto">
      <p className="text-[#8E8E8E] font-sans italic font-light text-sm md:text-base leading-relaxed antialiased">
        {t.content}
      </p>
    </div>
  </section>
);

export default CuratorsNote;
