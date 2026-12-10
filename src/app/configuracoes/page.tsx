import { requirePageUser } from "@/lib/auth";
import { AiSettingsForm } from "@/components/AiSettingsForm";

export const metadata = { title: "Configurações – Fichas RPG" };

export default async function Page() {
  await requirePageUser("/configuracoes");
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <h1 className="h1">Configurações</h1>
      <AiSettingsForm />
    </div>
  );
}
