import { Facebook, Instagram, Linkedin, type LucideIcon, Twitter } from "lucide-react";
import Link from "next/link";
import { COMPANY } from "@/core/company";
import type { HomeDict } from "@/types/dictionary";

/** An icon without a link yet is shown but goes nowhere. */
const SOCIAL_LINKS: { name: string; icon: LucideIcon; href?: string }[] = [
  { name: "Instagram", icon: Instagram, href: COMPANY.social.instagram },
  { name: "Facebook", icon: Facebook, href: COMPANY.social.facebook },
  { name: "LinkedIn", icon: Linkedin, href: COMPANY.social.linkedin },
  { name: "Twitter", icon: Twitter, href: COMPANY.social.twitter },
];
/** Shown once they are filled in (core/company.ts). */
const COMPANY_LINES = [
  COMPANY.address,
  COMPANY.phone,
  COMPANY.licenceNumber && `Licence ${COMPANY.licenceNumber}`,
].filter(Boolean);
const SOCIAL_CLASS =
  "flex items-center justify-center size-9 rounded-full border border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white transition-all duration-300";

const FooterLinks = ({ title, links }: { title: string; links: string[][] }) => (
  <div>
    <p className="font-sans text-xs font-bold tracking-[0.2em] mb-8 text-white uppercase">{title}</p>
    <ul className="space-y-4 text-zinc-400 text-sm font-sans">
      {links.map(([name, link]) => (
        <li key={name}>
          <Link href={link} className="hover:text-white transition-colors">
            {name}
          </Link>
        </li>
      ))}
    </ul>
  </div>
);

const Footer = ({ t }: { t: HomeDict }) => {
  const { about, sellers, legal, support } = t.footer.sections;
  return (
    <footer className="bg-black text-white pt-20 pb-10 border-t border-white/10">
      <div className="page-container">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-8 mb-20">
          <div className="col-span-1 lg:col-span-2">
            <div className="mb-8">
              <img
                loading="lazy"
                decoding="async"
                src="/images/logo/light-logo.svg"
                className="w-32"
                alt="My Dubai Broker"
              />
            </div>
            <p className="text-zinc-500 font-sans text-sm leading-relaxed">{t.footer.description}</p>
            {COMPANY_LINES.map((line) => (
              <p key={line} className="mt-3 text-zinc-500 font-sans text-sm">
                {line}
              </p>
            ))}
          </div>

          <FooterLinks {...about} />
          <FooterLinks {...sellers} />
          <FooterLinks {...legal} />
          <FooterLinks {...support} />
        </div>

        <div className="border-t border-white/15 pt-10 flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-xs text-zinc-600 font-sans order-2 md:order-1">
            {t.footer.copyright.replace("{{year}}", String(new Date().getFullYear()))}
          </p>

          <div className="flex gap-4 order-1 md:order-2">
            {SOCIAL_LINKS.map(({ name, icon: Icon, href }) =>
              href ? (
                <a key={name} href={href} aria-label={name} className={SOCIAL_CLASS}>
                  <Icon className="size-4" />
                </a>
              ) : (
                <span key={name} className={SOCIAL_CLASS}>
                  <Icon className="size-4" />
                </span>
              ),
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
export default Footer;
