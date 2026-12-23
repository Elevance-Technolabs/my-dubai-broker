type RedefiningSectionProps = {
  t: {
    redefining: {
      heading: { bold: string; light: string };
      content: string[];
    };
  };
};

const RedefiningSection = ({ t }: RedefiningSectionProps) => (
  <section className="py-20 page-container text-center">
    <h2 className="text-3xl font-canela text-slate-900 mb-16 leading-tight font-medium">
      <span className="relative inline-block border-b-2 border-gold pb-1 mb-2">
        <span className="font-medium">{t.redefining.heading.bold}</span>
      </span>{" "}
      {t.redefining.heading.light}
    </h2>
    <div className="max-w-3xl mx-auto space-y-12 text-slate-500 font-satoshi leading-relaxed text-sm md:text-base">
      {t.redefining.content.map((p, i) => (
        <p
          key={p}
          className={i === t.redefining.content.length - 1 ? "text-slate-900 font-bold leading-relaxed" : undefined}
        >
          {p}
        </p>
      ))}
    </div>
  </section>
);

export default RedefiningSection;
