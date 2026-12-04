"use client";
import { ABILITIES, ARMORS, BACKGROUNDS, CLASSES, CLASS_BY_ID, BG_BY_ID, FEATS, POINT_BUY_COST, SKILLS, SKILL_BY_KEY, SPECIES, SPECIES_BY_ID, STANDARD_ARRAY, WEAPONS, abMod, type Ab } from "@/rules/dnd/data";
import { fmtMod } from "@/rules/computed";
import { Checks, Confirm, Num, Section, Sel, Txt, type StepProps } from "./common";

export const DND_PC_STEPS = [
  { id: "base", label: "Básico" },
  { id: "origem", label: "Espécie e antecedente" },
  { id: "classe", label: "Classe" },
  { id: "atributos", label: "Atributos" },
  { id: "pericias", label: "Perícias" },
  { id: "vida", label: "Pontos de vida" },
  { id: "equipamento", label: "Equipamento e ataques" },
  { id: "magias", label: "Magias" },
  { id: "habilidades", label: "Habilidades e textos" },
] as const;

const GIANT = ["Nuvem (Salto da Nuvem)", "Fogo (Queimadura do Fogo)", "Gelo (Frio do Gelo)", "Colina (Tombo da Colina)", "Pedra (Resistência da Pedra)", "Tempestade (Trovão da Tempestade)"];

export function DndPcStep({ step, doc, upd }: StepProps<"dnd_pc"> & { step: string }) {
  const b = doc.build;
  const v = doc.version;
  const cls = CLASS_BY_ID[b.classId];
  const bg = BG_BY_ID[b.backgroundId];
  const sp = SPECIES_BY_ID[b.speciesId];
  const set = (fn: (bb: typeof b) => void) => upd((d) => { if (d.kind === "dnd_pc") fn(d.build); });

  switch (step) {
    case "base":
      return (
        <div className="space-y-4">
          <Txt label="Nome do personagem" value={doc.name} onChange={(x) => upd((d) => { d.name = x; })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Num label="Nível" value={b.level} min={1} max={20} onChange={(x) => set((bb) => { bb.level = Math.max(1, Math.min(20, x)); })} hint="Ao mudar o nível, PV, proficiência, recursos e magias são recalculados." />
            <Txt label="Jogador" value={doc.player} onChange={(x) => upd((d) => { d.player = x; })} />
            <Txt label="Tendência" value={b.alignment} onChange={(x) => set((bb) => { bb.alignment = x; })} />
          </div>
          <Confirm doc={doc} upd={upd} path="build.level" label="nível" />
          <Txt long label="Conceito" value={doc.concept} onChange={(x) => upd((d) => { d.concept = x; })} />
        </div>
      );
    case "origem":
      return (
        <div className="space-y-4">
          <Section title={v === "dnd-5e-2024" ? "Espécie" : "Raça"} aside={<Confirm doc={doc} upd={upd} path="build.speciesId" label="espécie" />}>
            <Sel label={v === "dnd-5e-2024" ? "Espécie" : "Raça"} value={b.speciesId} placeholder="Escolha…" onChange={(x) => set((bb) => { bb.speciesId = x; })}
              options={SPECIES.filter((s) => s.versions.includes(v)).map((s) => ({ value: s.id, label: s.name }))} />
            {sp && <ul className="text-sm text-stone-700">{sp.traits.map((t) => <li key={t.name}><strong>{t.name}.</strong> {t.text}</li>)}</ul>}
            {b.speciesId === "golias" && <Sel label="Ancestralidade Gigante" value={b.giantAncestry} placeholder="Escolha…" onChange={(x) => set((bb) => { bb.giantAncestry = x; })} options={GIANT.map((g) => ({ value: g, label: g }))} />}
          </Section>
          <Section title="Antecedente" aside={<Confirm doc={doc} upd={upd} path="build.backgroundId" label="antecedente" />}>
            <Sel label="Antecedente" value={b.backgroundId} placeholder="Escolha…" onChange={(x) => set((bb) => { bb.backgroundId = x; })}
              options={BACKGROUNDS.filter((x) => x.versions.includes(v)).map((x) => ({ value: x.id, label: x.name }))} />
            {bg && <p className="text-sm text-stone-700">Perícias: {bg.skills.map((s) => SKILL_BY_KEY[s]?.label).join(", ") || "escolha em Perícias (outra fonte)"}{v === "dnd-5e-2024" && bg.feat ? ` · Talento: ${FEATS.find((f) => f.id === bg.feat)?.name}` : ""}{bg.tool ? ` · Ferramenta: ${bg.tool}` : ""}</p>}
            <Txt label="Idiomas" value={b.languages} onChange={(x) => set((bb) => { bb.languages = x; })} />
          </Section>
        </div>
      );
    case "classe":
      return (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Sel label="Classe" value={b.classId} placeholder="Escolha…" onChange={(x) => set((bb) => { bb.classId = x; })} options={CLASSES.map((c) => ({ value: c.id, label: `${c.name} (d${c.hitDie})` }))} />
            {cls && (b.level >= cls.subclassLevel[v] || b.subclass) ? (
              <div>
                <Sel label="Subclasse" value={cls.subclasses.includes(b.subclass) ? b.subclass : b.subclass ? "__outra" : ""} placeholder="Escolha…" onChange={(x) => set((bb) => { bb.subclass = x === "__outra" ? bb.subclass || "Outra" : x; })}
                  options={[...cls.subclasses.map((s) => ({ value: s, label: s })), { value: "__outra", label: "Outra (do livro da mesa)" }]} />
                {b.subclass && !cls.subclasses.includes(b.subclass) && <Txt label="Nome da subclasse do livro" value={b.subclass} onChange={(x) => set((bb) => { bb.subclass = x; })} hint="Efeitos de subclasses fora da base integrada ficam como habilidades manuais com fonte." />}
              </div>
            ) : cls ? <p className="text-sm text-stone-600">Subclasse a partir do nível {cls.subclassLevel[v]}.</p> : null}
          </div>
          <Confirm doc={doc} upd={upd} path="build.classId" label="classe" />
          {cls && <div className="text-sm text-stone-700"><p>Resistências: {cls.saves.map((s) => ABILITIES.find((a) => a.key === s)?.short).join(", ")} · Armaduras: {cls.armor.join(", ") || "nenhuma"}{cls.shields ? ", escudos" : ""}</p>
            <ul className="mt-2 list-disc pl-5">{cls.features.filter((f) => f.level <= b.level).map((f, i) => <li key={i}><strong>{f.name}</strong> (nível {f.level})</li>)}</ul></div>}
        </div>
      );
    case "atributos": {
      const base = b.baseAbilities;
      const cost = Object.values(base).reduce((s, x) => s + (POINT_BUY_COST[x] ?? 0), 0);
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-56"><Sel label="Método" value={b.abilityMethod} onChange={(x) => set((bb) => { bb.abilityMethod = x as typeof bb.abilityMethod; if (x === "padrao") bb.baseAbilities = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }; if (x === "compra") bb.baseAbilities = { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }; })}
              options={[{ value: "manual", label: "Valores informados" }, { value: "padrao", label: "Conjunto padrão (15,14,13,12,10,8)" }, { value: "compra", label: "Compra de pontos (27)" }, { value: "rolado", label: "Rolados pelo jogador" }]} /></div>
            <Confirm doc={doc} upd={upd} path="build.baseAbilities" label="atributos" />
          </div>
          {b.abilityMethod === "compra" && <p className={`text-sm ${cost > 27 ? "text-red-800" : "text-stone-700"}`}>Pontos usados: {cost} de 27</p>}
          {b.abilityMethod === "padrao" && <p className="text-sm text-stone-700">Distribua: {STANDARD_ARRAY.join(", ")}</p>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {ABILITIES.map((a) => (
              <Num key={a.key} label={`${a.label} (${a.short}) base`} value={base[a.key]} min={1} max={30} onChange={(x) => set((bb) => { bb.baseAbilities = { ...bb.baseAbilities, [a.key]: x }; })} hint={`mod. ${fmtMod(abMod(base[a.key]))} antes dos bônus`} />
            ))}
          </div>
          <Section title={v === "dnd-5e-2024" ? `Aumentos do antecedente${bg ? ` (${(bg.abilityOptions ?? []).map((o) => ABILITIES.find((a) => a.key === o)?.short).join(", ")})` : ""}` : "Bônus raciais à escolha"}>
            {v === "dnd-5e-2014" && sp?.abilityBonus && <p className="text-sm text-stone-700">Bônus fixos de {sp.name}: {Object.entries(sp.abilityBonus).map(([k, x]) => `${ABILITIES.find((a) => a.key === k)?.short} +${x}`).join(", ")} (aplicados automaticamente).</p>}
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {ABILITIES.filter((a) => v === "dnd-5e-2014" || !bg || (bg.abilityOptions ?? []).includes(a.key)).map((a) => (
                <Num key={a.key} label={a.short} value={b.originBonuses[a.key] ?? 0} min={0} max={2} onChange={(x) => set((bb) => { bb.originBonuses = { ...bb.originBonuses, [a.key]: x || undefined }; })} />
              ))}
            </div>
          </Section>
          <Section title="Aumentos de atributo por nível e talentos">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {ABILITIES.map((a) => <Num key={a.key} label={a.short} value={b.asiBonuses[a.key as Ab] ?? 0} min={0} max={10} onChange={(x) => set((bb) => { bb.asiBonuses = { ...bb.asiBonuses, [a.key]: x || undefined }; })} />)}
            </div>
            <Checks legend="Talentos" value={b.feats} onChange={(x) => set((bb) => { bb.feats = x; })} options={FEATS.map((f) => ({ value: f.id, label: f.name, note: f.id === bg?.feat && v === "dnd-5e-2024" ? " (do antecedente)" : undefined }))} hint="Talentos fora da base integrada: adicione em Habilidades com a fonte." />
          </Section>
        </div>
      );
    }
    case "pericias": {
      const list = cls ? (cls.skillList === "any" ? SKILLS.map((s) => s.key) : cls.skillList) : [];
      return (
        <div className="space-y-4">
          {!cls ? <p className="text-sm text-amber-900">Escolha a classe antes das perícias.</p> : (
            <Checks legend={`Perícias de ${cls.name}`} max={cls.skillCount} value={b.skillChoices} onChange={(x) => set((bb) => { bb.skillChoices = x; })}
              options={list.map((k) => ({ value: k, label: SKILL_BY_KEY[k].label, disabled: (b.skillChoices.length >= cls.skillCount && !b.skillChoices.includes(k)) || !!bg?.skills.includes(k), note: bg?.skills.includes(k) ? " (já do antecedente)" : undefined }))} />
          )}
          <Checks legend="Perícias de outras fontes (talentos, espécie, antecedente do livro)" value={b.extraSkills} onChange={(x) => set((bb) => { bb.extraSkills = x; })} options={SKILLS.map((s) => ({ value: s.key, label: s.label }))} />
          <Checks legend="Especialização" value={b.expertise} onChange={(x) => set((bb) => { bb.expertise = x; })} options={SKILLS.map((s) => ({ value: s.key, label: s.label }))} hint="Somente se uma característica conceder (ex.: Ladino, Bardo)." />
        </div>
      );
    }
    case "vida":
      return (
        <div className="space-y-4">
          <Sel label="Método de PV" value={b.hpMethod} onChange={(x) => set((bb) => { bb.hpMethod = x as "media" | "rolado"; })} options={[{ value: "media", label: "Média fixa por nível" }, { value: "rolado", label: "Vida rolada (informe os resultados)" }]}
            hint="Nível 1 sempre usa o valor máximo do dado. O método padrão vem do conjunto da mesa." />
          {b.hpMethod === "rolado" && cls && b.level > 1 && (
            <div>
              <p className="text-sm text-stone-700">Informe o resultado de cada rolagem de d{cls.hitDie}. Os valores ficam guardados e o sistema nunca rola de novo.</p>
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {Array.from({ length: b.level - 1 }, (_, i) => (
                  <Num key={i} label={`Nível ${i + 2}`} value={b.hpRolls[i] ?? NaN} min={1} max={cls.hitDie} onChange={(x) => set((bb) => { const r = [...bb.hpRolls]; r[i] = Math.max(1, Math.min(cls.hitDie, x)); bb.hpRolls = r.map((y) => y ?? 1); })} />
                ))}
              </div>
            </div>
          )}
        </div>
      );
    case "equipamento":
      return (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Sel label="Armadura" value={b.armorId} onChange={(x) => set((bb) => { bb.armorId = x; })} options={ARMORS.map((a) => ({ value: a.id, label: `${a.name}${a.type !== "nenhuma" ? ` (${a.type}, ${a.base}${a.dexCap === null ? " + DES" : a.dexCap ? ` + DES máx. ${a.dexCap}` : ""})` : ""}` }))} />
            <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" className="h-5 w-5" checked={b.shield} onChange={(e) => set((bb) => { bb.shield = e.target.checked; })} /> Escudo (+2 CA)</label>
          </div>
          <Checks legend="Armas" value={b.weapons} onChange={(x) => set((bb) => { bb.weapons = x; })} options={WEAPONS.map((w) => ({ value: w.id, label: `${w.name} (${w.dmg})` }))} />
          <Section title="Ataques personalizados" aside={<button type="button" className="btn-secondary btn-sm" onClick={() => set((bb) => { bb.customAttacks = [...bb.customAttacks, { name: "Novo ataque", bonus: "+0", damage: "1d6", notes: "" }]; })}>Adicionar</button>}>
            {b.customAttacks.map((a, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-stone-200 p-2 sm:grid-cols-5">
                <Txt label="Nome" value={a.name} onChange={(x) => set((bb) => { bb.customAttacks[i] = { ...bb.customAttacks[i], name: x }; })} />
                <Txt label="Acerto" value={a.bonus} onChange={(x) => set((bb) => { bb.customAttacks[i] = { ...bb.customAttacks[i], bonus: x }; })} />
                <Txt label="Dano" value={a.damage} onChange={(x) => set((bb) => { bb.customAttacks[i] = { ...bb.customAttacks[i], damage: x }; })} />
                <Txt label="Notas" value={a.notes} onChange={(x) => set((bb) => { bb.customAttacks[i] = { ...bb.customAttacks[i], notes: x }; })} />
                <button type="button" className="btn-danger btn-sm self-end" onClick={() => set((bb) => { bb.customAttacks = bb.customAttacks.filter((_, j) => j !== i); })}>Remover</button>
              </div>
            ))}
          </Section>
          <Txt long label="Outros itens" value={b.equipment} onChange={(x) => set((bb) => { bb.equipment = x; })} />
        </div>
      );
    case "magias":
      return (
        <div className="space-y-3 text-sm text-stone-700">
          {cls?.caster === "none" || !cls ? <p>{cls ? `${cls.name} não conjura magias pela classe.` : "Escolha a classe primeiro."} Magias de talentos ou itens podem ser adicionadas em Habilidades (categoria Magia).</p> : (
            <p>CD, ataque e espaços de magia aparecem na prévia. Adicione magias em “Habilidades e textos” com a categoria “Magia” e o círculo; use “Fontes” para citar a página do livro.</p>
          )}
          <ManualPrepared doc={doc} upd={upd} />
        </div>
      );
    default:
      return null;
  }
}

function ManualPrepared({ doc, upd }: StepProps<"dnd_pc">) {
  const cls = CLASS_BY_ID[doc.build.classId];
  if (!cls || cls.caster === "none" || doc.version !== "dnd-5e-2024") return null;
  const m = doc.manual["spell.prepared"] ?? { value: "", origin: "" };
  const setM = (patch: Partial<typeof m>) => upd((d) => { const n = { ...m, ...patch }; if (!n.value && !n.origin) delete d.manual["spell.prepared"]; else d.manual["spell.prepared"] = n; });
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
      <p className="font-semibold text-amber-900">Magias preparadas (2024): sem cálculo automático</p>
      <p className="text-xs text-amber-900">Esta regra ainda não está implementada e testada. Preencha com o valor da tabela da classe e registre de onde veio.</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Txt label="Quantidade" value={m.value} onChange={(x) => setM({ value: x })} />
        <Txt label="Origem do valor" value={m.origin} onChange={(x) => setM({ origin: x })} placeholder="Ex.: Livro do Jogador, tabela do Mago" />
      </div>
    </div>
  );
}
