import { ErrorState } from "@/components/states/error-state";

// A dashboard URL no page claims ([...rest]), or a page whose record does not exist or belongs to another
// academy (the API answers 404 so it never confirms the record exists; the page calls notFound()).
export default function DashboardNotFound() {
  return <ErrorState kind={404} />;
}
