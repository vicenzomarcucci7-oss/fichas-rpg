import { Suspense } from "react";
import { requirePageUser } from "@/lib/auth";
import { CreateWizard } from "@/components/CreateWizard";

export const metadata = { title: "Criar ficha – Fichas RPG" };

export default async function Page() {
  await requirePageUser("/criar");
  return <Suspense><CreateWizard /></Suspense>;
}
