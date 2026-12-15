// Shared by BaseLayout and the standalone day plan and newsletter archive pages.
export const siteUrl = "https://southbaytoday.org";

export const websiteSchema = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: "The South Bay Today",
      alternateName: "South Bay Today",
      url: siteUrl,
      logo: `${siteUrl}/icon-512.png`,
      email: "hello@southbaytoday.org",
      parentOrganization: {
        "@type": "Organization",
        name: "Stoa Works LLC",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      name: "The South Bay Today",
      alternateName: "South Bay Today",
      url: siteUrl,
      publisher: { "@id": `${siteUrl}/#organization` },
      inLanguage: "en-US",
      description:
        "Day plans, events, restaurants, and local government coverage across the South Bay: San José, Campbell, Los Gatos, Mountain View, Palo Alto, and more.",
    },
  ],
});
