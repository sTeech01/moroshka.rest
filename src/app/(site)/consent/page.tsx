import { CmsPage, cmsPageMetadata } from "@/components/cms-page";

export const generateMetadata = () => cmsPageMetadata("consent");

export default function Page() {
  return <CmsPage slug="consent" />;
}
