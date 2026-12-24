import React from "react";
import { getHomepageData } from "@/lib/db/public-queries";
import { CHALIYAM_FAQS } from "@/lib/constants";
import { JsonLd } from "@/components/seo/JsonLd";
import { HomeClient } from "@/components/home/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const {
    settings,
    siteSlots,
    hubCategories,
    dirCategories,
    tourismCategories,
    featuredAds,
    featuredListings,
    transportPreview,
    tourismPreview,
    prominentPeople,
    plans,
    counts,
  } = await getHomepageData();

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: CHALIYAM_FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.a,
      },
    })),
  };

  return (
    <>
      <JsonLd data={faqSchema} />
      <HomeClient
        featuredListings={featuredListings}
        transportPreview={transportPreview}
        tourismPreview={tourismPreview}
        prominentPeople={prominentPeople}
        plans={plans}
        counts={counts}
        freePlatformOverride={settings.freePlatformOverride}
        siteSlots={siteSlots}
        hubCategories={hubCategories}
        dirCategories={dirCategories}
        tourismCategories={tourismCategories}
        featuredAds={featuredAds}
        adInquiryEmail={settings.adInquiryEmail}
        adRateCardText={settings.adRateCardText}
      />
    </>
  );
}
