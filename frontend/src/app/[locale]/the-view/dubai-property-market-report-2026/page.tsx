import JsonLd from "@/components/seo/JsonLd";
import FullArticleContent from "@/components/views/FullArticleContent";
import type { LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata, pageText } from "@/lib/seo";
import { articleData } from "@/lib/structuredData";

const PATH = "/the-view/dubai-property-market-report-2026";

export const generateMetadata = pageMetadata(PATH, "article");

export default async function ArticleReportPage({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "blog", "blogArticle"]);
  const { title, published, image } = t.blogArticle.report2026;
  const { description } = pageText(locale, PATH);

  return (
    <>
      <JsonLd data={articleData({ path: PATH, title, description, image, published }, locale)} />
      <FullArticleContent
        t={t}
        locale={locale}
        steps={[
          { name: t.home.navbar.menu.theView, path: "/the-view" },
          { name: title, path: PATH },
        ]}
      />
    </>
  );
}
