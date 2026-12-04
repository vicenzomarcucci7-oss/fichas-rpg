import { requirePageUser } from "@/lib/auth";
import { SheetList } from "@/components/SheetList";

export const metadata = { title: "Minhas fichas – Fichas RPG" };

export default async function Page() {
  await requirePageUser("/fichas");
  return <SheetList />;
}
