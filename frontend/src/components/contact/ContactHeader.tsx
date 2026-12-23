import type { ContactDict } from "@/types/dictionary";

type ContactHeaderProps = {
  dict: ContactDict;
};

const ContactHeader = ({ dict }: ContactHeaderProps) => {
  return (
    <section className="page-container text-center">
      <div className="bg-bg-light py-50 px-6">
        <h1 className="text-4xl md:text-5xl font-serif text-black mb-6 font-light">{dict.hero.title}</h1>
        <p className="text-zinc-400 font-sans text-sm tracking-wide font-light">{dict.hero.subtitle}</p>
      </div>
    </section>
  );
};

export default ContactHeader;
