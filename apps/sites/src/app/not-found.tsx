import { SiteErrorState } from "@/components/states/site-error-state";

export default function NotFound() {
  return <SiteErrorState kind={404} />;
}
