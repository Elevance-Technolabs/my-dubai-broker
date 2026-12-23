"use client";
import { ArrowRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CATEGORIES, type CategorySlug, categoryPath, ideaPath } from "@/data/categories";
import { type Locale, localePath } from "@/i18n/config";
import { cn } from "@/lib/utils/cn";
import type { HomeDict } from "@/types/dictionary";
import Button from "../ui/Button";

type MegaMenu = {
  columns: { title: string; items: string[] }[];
  featured: { image: string; description: string; title?: string; subtitle?: string; linkText?: string };
};

type NavbarProps = {
  t: HomeDict;
  wrapperClassName?: string;
  textClassName?: string;
  sellWithUsClassName?: string;
  loginBtnClasses?: string;
  locale: Locale;
  scrollWrapperClassName?: string;
  scrollTextClassName?: string;
  navClassName?: string;
};

const Navbar = ({
  t,
  wrapperClassName,
  textClassName,
  sellWithUsClassName,
  locale,
  scrollWrapperClassName,
  scrollTextClassName,
  navClassName,
  loginBtnClasses,
}: NavbarProps) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);

  const isRtl = locale === "ar";
  const megaMenus: Record<string, MegaMenu> = t.navbar.megaMenu;

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Fetch the (small) mega-menu pictures once the page is idle, so the first
  // hover shows its picture at once instead of waiting for a download.
  useEffect(() => {
    const urls = Object.values(megaMenus).map((menu) => menu.featured.image);
    const preload = () => {
      for (const url of urls) {
        const img = new Image();
        img.decoding = "async";
        img.src = url;
      }
    };
    // Safari has no requestIdleCallback.
    if (typeof window.requestIdleCallback !== "function") {
      const timer = setTimeout(preload, 1500);
      return () => clearTimeout(timer);
    }
    const handle = window.requestIdleCallback(preload, { timeout: 3000 });
    return () => window.cancelIdleCallback(handle);
  }, [megaMenus]);

  // Prevent scroll when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "unset";
  }, [mobileMenuOpen]);

  // Hovering only changes colours (background, shadow, text); the height
  // changes only on scroll. Animating the height on hover made the whole
  // header re-layout on every frame, which is what felt laggy.
  const solid = scrolled || !!hoveredItem || mobileMenuOpen;
  const navClasses = cn(
    solid ? "bg-white shadow-md" : "bg-transparent shadow-none",
    scrolled || mobileMenuOpen ? "py-4" : "py-6",
    solid ? scrollWrapperClassName : navClassName,
  );

  const textClasses = solid
    ? cn("text-slate-900", scrollTextClassName, textClassName)
    : cn("text-white", textClassName);

  const pathTo = (path: string) => localePath(locale, path);
  const menuItems: { key: string; label: string; href: string }[] = [
    ...CATEGORIES.map((category) => ({
      key: category.key,
      label: t.navbar.menu[category.key],
      href: pathTo(categoryPath(category)),
    })),
    { key: "theView", label: t.navbar.menu.theView, href: pathTo("/the-view") },
  ];

  const megaMenuContent = hoveredItem ? megaMenus[hoveredItem] : undefined;
  const hoveredSlug = CATEGORIES.find(({ key }) => key === hoveredItem)?.slug;
  /** Where a mega-menu entry leads: its area, brand or type, or else the category. */
  const megaMenuHref = (slug: CategorySlug, idea: string) => pathTo(ideaPath(slug, idea, categoryPath({ slug })));

  return (
    <nav
      className={cn(
        "fixed w-full z-50 transition-[background-color,box-shadow,padding] duration-300 ease-out",
        navClasses,
        wrapperClassName,
      )}
      onMouseLeave={() => setHoveredItem(null)}
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="page-container flex justify-between items-center relative z-20">
        <div className="flex items-center gap-19 xl:gap-27">
          <Link
            href={pathTo("/")}
            className={cn(
              "font-canela font-bold tracking-widest leading-none text-xs md:text-sm transition-colors duration-300",
              textClasses,
            )}
          >
            <div className="block">MY</div>
            <div className="block">DUBAI</div>
            <div className="block">BROKER.</div>
          </Link>

          {/* Desktop Menu */}
          <div
            className={cn(
              "hidden font-satoshi xl:flex items-center gap-10 text-sm font-semibold tracking-wide transition-colors duration-300",
              textClasses,
            )}
          >
            {menuItems.map((item) => (
              // biome-ignore lint/a11y/noStaticElementInteractions: the big menu is a mouse extra; the link works without it
              <div key={item.key} className="relative py-4" onMouseEnter={() => setHoveredItem(item.key)}>
                <Link
                  href={item.href}
                  className={cn(
                    "transition-colors duration-300 hover:text-gold tracking-wider font-medium uppercase text-[11px]",
                    hoveredItem === item.key ? "text-gold" : "",
                  )}
                >
                  {item.label}
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Desktop Buttons */}
        <div className={cn("hidden xl:flex items-center gap-6 transition-colors duration-300", textClasses)}>
          <Link href={pathTo("/sell-with-us")}>
            <Button
              variant="ghost"
              className={cn(
                "h-10 px-6 text-[10px] font-bold tracking-[0.2em] uppercase",
                solid ? "text-black/90" : "text-white",
                sellWithUsClassName,
              )}
            >
              {t.navbar.cta.sellWithUs}
            </Button>
          </Link>
          <Link href={pathTo("/login")}>
            <Button
              variant="outline"
              className={cn(
                "h-9 px-8 text-[10px] rounded-full font-bold tracking-[0.2em] uppercase border",
                solid ? "text-black border-slate-200" : "text-white border-white/30",
                loginBtnClasses,
              )}
            >
              {t.navbar.cta.login}
            </Button>
          </Link>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          className={cn("xl:hidden p-2 -me-2", textClasses)}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* --- DESKTOP MEGA MENU --- */}
      {megaMenuContent && hoveredSlug && (
        <div className="absolute top-full left-0 w-full bg-white border-t border-slate-100 shadow-2xl py-14 animate-mega-in z-10 hidden xl:block">
          <div className="page-container">
            <div className="grid grid-cols-12 gap-4 items-start">
              <div className="col-span-6 grid grid-cols-3 gap-8">
                {megaMenuContent.columns.map((col) => (
                  <div key={col.title}>
                    <p className="font-satoshi text-[10px] uppercase tracking-[0.2em] text-slate-900 font-bold mb-6 border-b border-gold/30 pb-2 inline-block">
                      {col.title}
                    </p>
                    <ul className="space-y-4">
                      {col.items.map((link) => (
                        <li key={link}>
                          <Link
                            href={megaMenuHref(hoveredSlug, link)}
                            className="text-slate-500 hover:text-gold text-[13px] transition-colors font-medium block"
                            onClick={() => setHoveredItem(null)}
                          >
                            {link}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="col-span-3 px-4">
                <div className="relative aspect-4/3 overflow-hidden rounded-sm shadow-sm">
                  <img
                    src={megaMenuContent.featured.image}
                    alt=""
                    width={640}
                    height={480}
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="col-span-3 flex flex-col justify-center pl-6 rtl:pl-0 rtl:pr-6">
                {megaMenuContent.featured.title && (
                  <p className="font-canela text-2xl text-slate-900 mb-1 leading-tight">
                    {megaMenuContent.featured.title}
                  </p>
                )}
                {megaMenuContent.featured.subtitle && (
                  <p className="text-slate-400 text-[10px] uppercase tracking-widest mb-4 font-satoshi">
                    {megaMenuContent.featured.subtitle}
                  </p>
                )}
                {megaMenuContent.featured.linkText && (
                  <Link
                    href={megaMenuHref(hoveredSlug, megaMenuContent.featured.title ?? "")}
                    className="flex items-center gap-2 text-gold text-[10px] font-bold tracking-[0.15em] mb-6 group"
                    onClick={() => setHoveredItem(null)}
                  >
                    {megaMenuContent.featured.linkText}{" "}
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform rtl:rotate-180" />
                  </Link>
                )}
                <p
                  className={cn(
                    "text-slate-600 italic font-canela text-sm leading-relaxed border-slate-100 px-4",
                    isRtl ? "border-r" : "border-l",
                  )}
                >
                  {megaMenuContent.featured.description}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- MOBILE OVERLAY MENU --- */}
      <div
        className={cn(
          "fixed inset-0 md:top-[92px] top-[80px] bg-white z-40 xl:hidden transition-transform duration-500 ease-in-out px-6 py-8 overflow-y-auto border-t border-slate-100",
          mobileMenuOpen ? "translate-x-0" : isRtl ? "translate-x-full" : "-translate-x-full",
        )}
      >
        <div className="flex flex-col space-y-4">
          {menuItems.map((item) => (
            <div key={item.key} className="border-b border-slate-50 pb-2">
              <Link
                href={item.href}
                className="text-slate-900 font-canela text-xl"
                onClick={() => setMobileMenuOpen(false)}
              >
                {item.label}
              </Link>
            </div>
          ))}
        </div>

        {/* Mobile CTAs */}
        <div className="mt-12 space-y-4">
          <Link href={pathTo("/sell-with-us")} className="block" onClick={() => setMobileMenuOpen(false)}>
            <Button className="w-full bg-slate-900 text-white rounded-none py-6 uppercase tracking-widest text-xs">
              {t.navbar.cta.sellWithUs}
            </Button>
          </Link>
          <Link href={pathTo("/login")} className="block" onClick={() => setMobileMenuOpen(false)}>
            <Button
              variant="outline"
              className="w-full border-slate-200 rounded-none py-6 uppercase tracking-widest text-xs text-slate-900"
            >
              {t.navbar.cta.login}
            </Button>
          </Link>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
