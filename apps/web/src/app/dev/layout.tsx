import { devOnly } from "./dev-only";

export default function DevLayout({ children }: { children: React.ReactNode }) {
  devOnly();
  return children;
}
