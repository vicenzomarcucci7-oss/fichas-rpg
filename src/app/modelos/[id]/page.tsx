import { requirePageUser } from "@/lib/auth";
import { TemplateMapper } from "@/components/TemplateMapper";

export const metadata = { title: "Mapear modelo de ficha – Fichas RPG" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePageUser(`/modelos/${id}`);
  return <TemplateMapper id={id} />;
}
