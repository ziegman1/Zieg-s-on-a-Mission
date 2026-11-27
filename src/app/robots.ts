import type { MetadataRoute } from "next";
import { LEGAL_CONFIG } from "@/data/legal-config";
import { getOneStorySeoOrigin } from "@/lib/one-story/site";

/**
 * Robots guidance for the ZOAM deployment.
 * Only when SEO canonical metadata is activated for the independent origin,
 * discourage indexing of legacy `/one-story` paths on the ZOAM host.
 * Draft/admin routes remain disallowed.
 */
export default function robots(): MetadataRoute.Robots {
  const zoamBase = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || LEGAL_CONFIG.siteUrl).replace(
    /\/$/,
    "",
  );
  const oneStorySeoOrigin = getOneStorySeoOrigin();

  const disallow = [
    "/admin/",
    "/api/",
    "/community/login",
    "/community/join",
    "/cart",
    "/checkout",
  ];

  if (oneStorySeoOrigin) {
    disallow.push("/one-story/", "/one-story");
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow,
      },
    ],
    sitemap: `${zoamBase}/sitemap.xml`,
    host: zoamBase.replace(/^https?:\/\//, ""),
  };
}
