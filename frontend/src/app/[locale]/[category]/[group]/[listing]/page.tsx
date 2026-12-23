import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import SectionWrapper from "@/components/layout/SectionWrapper";
import Newsletter from "@/components/newsletter/Newsletter";
import AgentSidebar from "@/components/property/AgentSidebar";
import PropertyGallery from "@/components/property/PropertyGallery";
import PropertyInfo from "@/components/property/PropertyInfo";
import SeeMoreProperties from "@/components/property/SeeMoreProperties";
import JsonLd from "@/components/seo/JsonLd";
import { TrackListingView } from "@/components/tracking/TrackListing";
import BackButton from "@/components/ui/BackButton";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { type LocaleParams, localePath } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { refFromSlug } from "@/lib/listingPath";
import { getPublicListing } from "@/lib/publicListing";
import { buildMetadata } from "@/lib/seo";
import { listingData } from "@/lib/structuredData";
import { listingPhotos } from "@/lib/utils/listingPhotos";
import { listingService } from "@/services/listing.service";

type Props = { params: Promise<LocaleParams & { category: string; group: string; listing: string }> };

// Built on the first visit and refreshed every minute, so a sold listing answers a real 404.
export const revalidate = 60;
export const generateStaticParams = () => [];

/** The listing its address points to. An older address of it (the title changed) moves to today's. */
const findListing = async (params: Props["params"]) => {
  const { locale, category, group, listing: slug } = await params;
  const ref = refFromSlug(slug);
  const listing = ref ? await getPublicListing(ref) : null;
  if (!listing) notFound();
  if (listing.path !== `/${category}/${group}/${slug}`) permanentRedirect(localePath(locale, listing.path));
  return { locale, listing };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, listing } = await findListing(params);
  const [photo] = listing.media.photos;
  return buildMetadata({
    locale,
    path: listing.path,
    title: listing.title,
    description: listing.description || listing.title,
    image: photo ? { url: photo, alt: listing.title } : undefined,
  });
}

export default async function ListingDetailsPage({ params }: Props) {
  const { locale, listing } = await findListing(params);
  const t = await getDictionary(locale, ["home"]);

  const related = await listingService.getPublicListings({
    category: listing.category,
    excludeId: listing.id,
    limit: 4,
  });

  return (
    <>
      <JsonLd data={listingData(listing, locale)} />
      <TrackListingView listingId={listing.id} />
      <Navbar
        t={t.home}
        wrapperClassName="bg-[#FFFFFF] shadow-sm"
        textClassName="text-black"
        sellWithUsClassName="text-black"
        loginBtnClasses="text-black border-slate-200"
        locale={locale}
      />
      <div className="bg-[#FFFFFF] pt-24">
        <SectionWrapper>
          <Breadcrumb steps={[...listing.placeSteps, { name: listing.title, path: listing.path }]} locale={locale} />
          <BackButton label="Back to Collection" className="mb-6" />
        </SectionWrapper>
      </div>
      <main className="bg-[#FFFFFF] min-h-screen pb-20">
        <SectionWrapper>
          <div className="mb-12">
            <PropertyGallery images={listingPhotos(listing)} title={listing.title} />
          </div>

          <div className="flex flex-col lg:flex-row gap-12 relative">
            {/* Main Content */}
            <div className="w-full lg:w-2/3">
              <PropertyInfo listing={listing} />
            </div>

            {/* Sidebar */}
            <div className="w-full lg:w-1/3 relative">
              <AgentSidebar listing={listing} />
            </div>
          </div>
        </SectionWrapper>

        {/* See More Properties */}
        <SectionWrapper>
          <SeeMoreProperties listings={related.data?.listings ?? []} />
        </SectionWrapper>
      </main>
      <SectionWrapper bg="bg-bg-light">
        <Newsletter t={t.home} />
      </SectionWrapper>
      <Footer t={t.home} />
    </>
  );
}
