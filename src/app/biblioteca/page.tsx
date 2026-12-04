import { requirePageUser } from "@/lib/auth";
import { Library } from "@/components/Library";

export const metadata = { title: "Livros e modelos – Fichas RPG" };

export default async function Page() {
  await requirePageUser("/biblioteca");
  return <Library />;
}
