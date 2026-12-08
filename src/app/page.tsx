import Link from "next/link";
import { DndArt, OpArt } from "@/components/Art";
import { IconD20, IconEye } from "@/components/icons";
import { HomeAsk } from "@/components/HomeAsk";

export default function Home() {
  return (
    <div>
      <section className="grid md:grid-cols-2">
        <div className="relative isolate min-h-[300px] overflow-hidden bg-verde-950 text-papel-100">
          <DndArt className="absolute inset-0 -z-10 h-full w-full opacity-90" />
          <div className="flex h-full flex-col justify-end bg-gradient-to-t from-verde-950/95 via-verde-950/50 to-transparent p-6">
            <p className="flex items-center gap-2 text-sm font-semibold text-cobre-400"><IconD20 className="h-5 w-5" /> Dungeons &amp; Dragons</p>
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">Personagens, monstros e chefes</h2>
            <p className="mt-1 max-w-md text-sm text-papel-200">Regras de 2014 e 2024, cálculos explicados passo a passo e exportação no modelo da sua mesa.</p>
          </div>
        </div>
        <div className="relative isolate min-h-[300px] overflow-hidden bg-grafite-950 text-papel-100">
          <OpArt className="absolute inset-0 -z-10 h-full w-full opacity-90" />
          <div className="flex h-full flex-col justify-end bg-gradient-to-t from-grafite-950/95 via-grafite-950/50 to-transparent p-6">
            <p className="flex items-center gap-2 text-sm font-semibold text-cobre-400"><IconEye className="h-5 w-5" /> Ordem Paranormal RPG</p>
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">Agentes e ameaças</h2>
            <p className="mt-1 max-w-md text-sm text-papel-200">NEX, PV, PE, Sanidade, perícias, rituais e criaturas com presença perturbadora.</p>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="h1 text-center">O que você quer criar?</h1>
        <p className="mt-2 text-center text-stone-700">Descreva em uma frase — por exemplo, “Crie o Zoro como agente de Ordem Paranormal com 35% de NEX” — ou monte passo a passo.</p>
        <HomeAsk />
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <Link href="/criar" className="btn-primary min-h-14 text-base">Criar ficha</Link>
          <Link href="/fichas" className="btn-secondary min-h-14 text-base">Minhas fichas</Link>
          <Link href="/biblioteca" className="btn-secondary min-h-14 text-base">Livros e modelos</Link>
        </div>
      </section>
    </div>
  );
}
