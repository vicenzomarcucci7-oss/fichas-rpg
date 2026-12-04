"use client";
import { ABILITIES, CR_LIST, SKILLS } from "@/rules/dnd/data";
import { crForParty } from "@/rules/dnd/monster";
import { ATTR_INCREASE_NEX, ELEMENTS, NEX_VALUES, OP_ATTRS, OP_CLASSES, OP_CLASS_BY_ID, OP_ORIGINS, OP_ORIGIN_BY_ID, OP_SKILLS, OP_SKILL_BY_KEY } from "@/rules/op/data";
import { opFinalAttrs } from "@/rules/op/agent";
import { Checks, Confirm, Num, Section, Sel, Txt, type StepProps } from "./common";

export const DND_MONSTER_STEPS = [
  { id: "base", label: "Conceito" },
  { id: "desafio", label: "Desafio" },
  { id: "atributos", label: "Atributos" },
  { id: "defesas", label: "Defesas e sentidos" },
  { id: "acoes", label: "Ações e traços" },
] as const;
export const OP_AGENT_STEPS = [
  { id: "base", label: "Básico e NEX" },
  { id: "origem", label: "Origem" },
  { id: "classe", label: "Classe e trilha" },
  { id: "atributos", label: "Atributos" },
  { id: "pericias", label: "Perícias" },
  { id: "equipamento", label: "Proteção e ataques" },
  { id: "habilidades", label: "Habilidades e rituais" },
] as const;
export const OP_THREAT_STEPS = [
  { id: "base", label: "Tipo, VD e elemento" },
  { id: "atributos", label: "Atributos" },
  { id: "defesas", label: "Defesas e presença" },
  { id: "acoes", label: "Ações e habilidades" },
] as const;

export function DndMonsterStep({ step, doc, upd }: StepProps<"dnd_monster"> & { step: string }) {
  const b = doc.build;
  const set = (fn: (bb: typeof b) => void) => upd((d) => { if (d.kind === "dnd_monster") fn(d.build); });
  switch (step) {
    case "base":
      return (
        <div className="space-y-4">
          <Txt label="Nome" value={doc.name} onChange={(x) => upd((d) => { d.name = x; })} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Sel label="Tamanho" value={b.size} onChange={(x) => set((bb) => { bb.size = x; })} options={["Miúdo", "Pequeno", "Médio", "Grande", "Enorme", "Imenso"].map((s) => ({ value: s, label: s }))} />
            <Txt label="Tipo de criatura" value={b.creatureType} onChange={(x) => set((bb) => { bb.creatureType = x; })} />
            <Txt label="Tendência" value={b.alignment} onChange={(x) => set((bb) => { bb.alignment = x; })} />
          </div>
          <Txt long label="Conceito e papel no encontro" value={doc.concept} onChange={(x) => upd((d) => { d.concept = x; })} />
        </div>
      );
    case "desafio": {
      const sug = crForParty(b.party.size, b.party.level, b.party.difficulty);
      return (
        <div className="space-y-4">
          <Sel label="Definir por" value={b.mode} onChange={(x) => set((bb) => { bb.mode = x as "nd" | "grupo"; })} options={[{ value: "nd", label: "ND alvo" }, { value: "grupo", label: "Tamanho e nível do grupo" }]} />
          {b.mode === "grupo" && (
            <div className="grid gap-3 sm:grid-cols-3">
              <Num label="Personagens" value={b.party.size} min={1} max={10} onChange={(x) => set((bb) => { bb.party = { ...bb.party, size: x }; })} />
              <Num label="Nível dos personagens" value={b.party.level} min={1} max={20} onChange={(x) => set((bb) => { bb.party = { ...bb.party, level: x }; })} />
              <Sel label="Dificuldade" value={b.party.difficulty} onChange={(x) => set((bb) => { bb.party = { ...bb.party, difficulty: x as "baixa" }; })} options={[{ value: "baixa", label: "Baixa" }, { value: "moderada", label: "Moderada" }, { value: "alta", label: "Alta" }]} />
              <div className="sm:col-span-3 flex flex-wrap items-center gap-2 text-sm">
                <span>Sugestão: ND {sug.cr} (orçamento {sug.budget} XP).</span>
                <button type="button" className="btn-secondary btn-sm" onClick={() => set((bb) => { bb.targetCR = sug.cr; })}>Usar ND {sug.cr}</button>
              </div>
            </div>
          )}
          <Sel label="ND alvo" value={b.targetCR} onChange={(x) => set((bb) => { bb.targetCR = x; })} options={CR_LIST.map((c) => ({ value: c, label: c }))} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={b.isBoss} onChange={(e) => set((bb) => { bb.isBoss = e.target.checked; })} /> Chefe (PV ampliados e ações lendárias)</label>
          {b.isBoss && <Num label="Ações lendárias por rodada" value={b.legendaryPerRound} min={0} max={5} onChange={(x) => set((bb) => { bb.legendaryPerRound = x; })} />}
        </div>
      );
    }
    case "atributos":
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {ABILITIES.map((a) => <Num key={a.key} label={`${a.label} (${a.short})`} value={b.abilities[a.key]} min={1} max={30} onChange={(x) => set((bb) => { bb.abilities = { ...bb.abilities, [a.key]: x }; })} />)}
          </div>
          <Checks legend="Testes de resistência com proficiência" value={b.saves} onChange={(x) => set((bb) => { bb.saves = x; })} options={ABILITIES.map((a) => ({ value: a.key, label: a.label }))} />
          <Checks legend="Perícias com proficiência" value={b.skills} onChange={(x) => set((bb) => { bb.skills = x; })} options={SKILLS.map((s) => ({ value: s.key, label: s.label }))} />
        </div>
      );
    case "defesas":
      return (
        <div className="space-y-4">
          <Txt label="Deslocamento" value={b.speed} onChange={(x) => set((bb) => { bb.speed = x; })} />
          <Txt label="Sentidos" value={b.senses} onChange={(x) => set((bb) => { bb.senses = x; })} placeholder="Ex.: visão no escuro 18 m" />
          <Txt label="Idiomas" value={b.languages} onChange={(x) => set((bb) => { bb.languages = x; })} />
          <Txt long label="Resistências, imunidades e vulnerabilidades" value={b.defenses} onChange={(x) => set((bb) => { bb.defenses = x; })} />
        </div>
      );
    default:
      return null;
  }
}

export function OpAgentStep({ step, doc, upd }: StepProps<"op_agent"> & { step: string }) {
  const b = doc.build;
  const cls = OP_CLASS_BY_ID[b.classId];
  const origin = OP_ORIGIN_BY_ID[b.originId];
  const attrs = opFinalAttrs(doc);
  const set = (fn: (bb: typeof b) => void) => upd((d) => { if (d.kind === "op_agent") fn(d.build); });
  switch (step) {
    case "base":
      return (
        <div className="space-y-4">
          <Txt label="Nome do agente" value={doc.name} onChange={(x) => upd((d) => { d.name = x; })} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Sel label="NEX" value={String(b.nex)} onChange={(x) => set((bb) => { bb.nex = Number(x); })} options={NEX_VALUES.map((n) => ({ value: String(n), label: `${n}%` }))} hint="Mudar o NEX recalcula PV, PE, SAN e invalida escolhas fora do limite." />
            <Txt label="Patente" value={b.patente} onChange={(x) => set((bb) => { bb.patente = x; })} />
            <Txt label="Jogador" value={doc.player} onChange={(x) => upd((d) => { d.player = x; })} />
          </div>
          <Confirm doc={doc} upd={upd} path="build.nex" label="NEX" />
          <Txt long label="Conceito" value={doc.concept} onChange={(x) => upd((d) => { d.concept = x; })} />
        </div>
      );
    case "origem": {
      const m = doc.manual["originPower"] ?? { value: "", origin: "" };
      return (
        <div className="space-y-4">
          <Sel label="Origem" value={b.originId} placeholder="Escolha…" onChange={(x) => set((bb) => { bb.originId = x; })} options={OP_ORIGINS.map((o) => ({ value: o.id, label: o.name }))} />
          <Confirm doc={doc} upd={upd} path="build.originId" label="origem" />
          {origin && <p className="text-sm text-stone-700">Perícias treinadas: {origin.skills.map((s) => OP_SKILL_BY_KEY[s]?.label).join(", ") || "escolha 2 em Perícias"}</p>}
          {origin && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
              <p className="text-sm font-semibold text-amber-900">Poder de origem (texto do livro da mesa)</p>
              <div className="mt-2 grid gap-2">
                <Txt long label="Efeito" value={m.value} onChange={(x) => upd((d) => { d.manual["originPower"] = { ...m, value: x }; })} />
                <Txt label="Origem do texto" value={m.origin} onChange={(x) => upd((d) => { d.manual["originPower"] = { ...m, origin: x }; })} placeholder="Ex.: Livro de Regras, p. 23" />
              </div>
            </div>
          )}
        </div>
      );
    }
    case "classe":
      return (
        <div className="space-y-4">
          <Sel label="Classe" value={b.classId} placeholder="Escolha…" onChange={(x) => set((bb) => { bb.classId = x; })} options={OP_CLASSES.map((c) => ({ value: c.id, label: c.name }))} />
          <Confirm doc={doc} upd={upd} path="build.classId" label="classe" />
          {cls && b.nex >= 10 && <Sel label="Trilha" value={b.trilha} placeholder="Escolha…" onChange={(x) => set((bb) => { bb.trilha = x; })} options={[...cls.trilhas.map((t) => ({ value: t, label: t })), { value: "Outra (do livro da mesa)", label: "Outra (do livro da mesa)" }]} />}
          {cls && b.nex < 10 && <p className="text-sm text-stone-600">Trilha a partir de NEX 10%.</p>}
        </div>
      );
    case "atributos": {
      const allowed = ATTR_INCREASE_NEX.filter((n) => b.nex >= n);
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-56"><Sel label="Método" value={b.attrMethod} onChange={(x) => set((bb) => { bb.attrMethod = x as "criacao" | "manual"; })} options={[{ value: "criacao", label: "Regras de criação (4 pontos)" }, { value: "manual", label: "Valores informados" }]} /></div>
            <Confirm doc={doc} upd={upd} path="build.attributes" label="atributos" />
          </div>
          {b.attrMethod === "criacao" && <p className="text-sm text-stone-700">Todos começam em 1. Distribua 4 pontos (máximo 3 na criação). Reduzir um atributo a 0 dá 1 ponto extra.</p>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {OP_ATTRS.map((a) => <Num key={a.key} label={`${a.label} (${a.short})`} value={b.attributes[a.key]} min={0} max={10} onChange={(x) => set((bb) => { bb.attributes = { ...bb.attributes, [a.key]: Math.max(0, x) }; })} hint={`final: ${attrs[a.key]}`} />)}
          </div>
          {allowed.length > 0 && (
            <Section title={`Aumentos por NEX (${allowed.map((n) => `${n}%`).join(", ")})`}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {allowed.map((n, i) => (
                  <Sel key={n} label={`NEX ${n}%`} value={b.attrIncreases[i] ?? ""} placeholder="Escolha…" onChange={(x) => set((bb) => { const r = [...bb.attrIncreases]; if (x) r[i] = x as typeof r[number]; else r.splice(i, 1); bb.attrIncreases = r.filter(Boolean); })} options={OP_ATTRS.map((a) => ({ value: a.key, label: a.label }))} />
                ))}
              </div>
            </Section>
          )}
          {doc.houseVariants["determinacao"] && <ManualField doc={doc} upd={upd} k="pd" title="Pontos de Determinação (variante da mesa)" />}
        </div>
      );
    }
    case "pericias": {
      if (!cls) return <p className="text-sm text-amber-900">Escolha a classe antes das perícias.</p>;
      const fixed = new Set([...(origin?.skills ?? []), ...b.originSkillsCustom, ...cls.autoSkills, ...Object.values(b.classChoices)]);
      const expected = cls.extraSkills + attrs.int;
      const trained = new Set([...fixed, ...b.trainedSkills]);
      return (
        <div className="space-y-4">
          {origin && origin.skills.length === 0 && (
            <Checks legend="Perícias da origem (escolha 2)" max={2} value={b.originSkillsCustom} onChange={(x) => set((bb) => { bb.originSkillsCustom = x.slice(0, 2); })} options={OP_SKILLS.map((s) => ({ value: s.key, label: s.label }))} />
          )}
          {cls.choiceSkills.map((ch) => (
            <Sel key={ch.key} label={ch.options.map((o) => OP_SKILL_BY_KEY[o].label).join(" ou ")} value={b.classChoices[ch.key]} placeholder="Escolha…" onChange={(x) => set((bb) => { bb.classChoices = { ...bb.classChoices, [ch.key]: x }; })} options={ch.options.map((o) => ({ value: o, label: OP_SKILL_BY_KEY[o].label }))} />
          ))}
          <Checks legend={`Perícias treinadas de ${cls.name} (${cls.extraSkills} + Intelecto ${attrs.int})`} max={expected} value={b.trainedSkills} onChange={(x) => set((bb) => { bb.trainedSkills = x; })}
            options={OP_SKILLS.map((s) => ({ value: s.key, label: s.label, disabled: fixed.has(s.key) || (b.trainedSkills.length >= expected && !b.trainedSkills.includes(s.key)), note: fixed.has(s.key) ? " (já treinada)" : undefined }))} />
          {b.nex >= 35 && <Checks legend={`Grau Veterano (NEX 35%: ${cls.gradeIncrease} + INT)`} max={cls.gradeIncrease + attrs.int} value={b.veteranSkills} onChange={(x) => set((bb) => { bb.veteranSkills = x; })} options={OP_SKILLS.filter((s) => trained.has(s.key)).map((s) => ({ value: s.key, label: s.label }))} />}
          {b.nex >= 70 && <Checks legend="Grau Expert (NEX 70%)" max={cls.gradeIncrease + attrs.int} value={b.expertSkills} onChange={(x) => set((bb) => { bb.expertSkills = x; })} options={OP_SKILLS.filter((s) => b.veteranSkills.includes(s.key)).map((s) => ({ value: s.key, label: s.label }))} />}
        </div>
      );
    }
    case "equipamento":
      return (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Sel label="Proteção" value={b.protection} onChange={(x) => set((bb) => { bb.protection = x as typeof bb.protection; })} options={[{ value: "nenhuma", label: "Nenhuma" }, { value: "leve", label: "Proteção leve (+5)" }, { value: "pesada", label: "Proteção pesada (+10)" }]} />
            <Num label="Outros bônus de Defesa" value={b.defenseBonus} min={-10} max={20} onChange={(x) => set((bb) => { bb.defenseBonus = x; })} />
          </div>
          <Section title="Ataques" aside={<button type="button" className="btn-secondary btn-sm" onClick={() => set((bb) => { bb.attacks = [...bb.attacks, { name: "Novo ataque", skill: "luta", damage: "1d6", critical: "20", range: "", notes: "" }]; })}>Adicionar ataque</button>}>
            {b.attacks.map((a, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-stone-200 p-2 sm:grid-cols-6">
                <Txt label="Arma" value={a.name} onChange={(x) => set((bb) => { bb.attacks[i] = { ...bb.attacks[i], name: x }; })} />
                <Sel label="Perícia" value={a.skill} onChange={(x) => set((bb) => { bb.attacks[i] = { ...bb.attacks[i], skill: x as "luta" }; })} options={[{ value: "luta", label: "Luta" }, { value: "pontaria", label: "Pontaria" }]} />
                <Txt label="Dano" value={a.damage} onChange={(x) => set((bb) => { bb.attacks[i] = { ...bb.attacks[i], damage: x }; })} />
                <Txt label="Crítico" value={a.critical} onChange={(x) => set((bb) => { bb.attacks[i] = { ...bb.attacks[i], critical: x }; })} />
                <Txt label="Alcance" value={a.range} onChange={(x) => set((bb) => { bb.attacks[i] = { ...bb.attacks[i], range: x }; })} />
                <button type="button" className="btn-danger btn-sm self-end" onClick={() => set((bb) => { bb.attacks = bb.attacks.filter((_, j) => j !== i); })}>Remover</button>
              </div>
            ))}
          </Section>
          <Txt long label="Inventário" value={b.equipment} onChange={(x) => set((bb) => { bb.equipment = x; })} />
        </div>
      );
    default:
      return null;
  }
}

function ManualField({ doc, upd, k, title }: { doc: StepProps<"op_agent">["doc"]; upd: StepProps<"op_agent">["upd"]; k: string; title: string }) {
  const m = doc.manual[k] ?? { value: "", origin: "" };
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
      <p className="text-sm font-semibold text-amber-900">{title}: preenchimento manual</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Txt label="Valor" value={m.value} onChange={(x) => upd((d) => { d.manual[k] = { ...m, value: x }; })} />
        <Txt label="Origem do valor" value={m.origin} onChange={(x) => upd((d) => { d.manual[k] = { ...m, origin: x }; })} />
      </div>
    </div>
  );
}

export function OpThreatStep({ step, doc, upd }: StepProps<"op_threat"> & { step: string }) {
  const b = doc.build;
  const set = (fn: (bb: typeof b) => void) => upd((d) => { if (d.kind === "op_threat") fn(d.build); });
  const creature = b.threatType === "criatura";
  switch (step) {
    case "base":
      return (
        <div className="space-y-4">
          <Txt label="Nome" value={doc.name} onChange={(x) => upd((d) => { d.name = x; })} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Sel label="Tipo" value={b.threatType} onChange={(x) => set((bb) => { bb.threatType = x as "criatura"; if (x === "humano") bb.presence = { enabled: false }; })} options={[{ value: "criatura", label: "Criatura paranormal" }, { value: "humano", label: "Adversário humano" }]} />
            <Num label="VD" value={b.vd} min={5} max={400} step={5} onChange={(x) => set((bb) => { bb.vd = x; })} />
            <Sel label="Tamanho" value={b.size} onChange={(x) => set((bb) => { bb.size = x; })} options={["Minúsculo", "Pequeno", "Médio", "Grande", "Enorme", "Colossal"].map((s) => ({ value: s, label: s }))} />
            {creature && <Sel label="Elemento" value={b.element} placeholder="Escolha…" onChange={(x) => set((bb) => { bb.element = x as typeof bb.element; })} options={Object.entries(ELEMENTS).map(([k, v]) => ({ value: k, label: v }))} />}
          </div>
          {!creature && <p className="text-sm text-stone-600">Adversário humano: elemento, presença perturbadora e Enigma de Medo não se aplicam.</p>}
          <Txt long label="Conceito" value={doc.concept} onChange={(x) => upd((d) => { d.concept = x; })} />
        </div>
      );
    case "atributos":
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {OP_ATTRS.map((a) => <Num key={a.key} label={`${a.label} (${a.short})`} value={b.attributes[a.key]} min={0} max={10} onChange={(x) => set((bb) => { bb.attributes = { ...bb.attributes, [a.key]: x }; })} />)}
          </div>
          <Txt long label="Perícias (texto do bloco)" value={b.skillsText} onChange={(x) => set((bb) => { bb.skillsText = x; })} placeholder="Ex.: Luta 3d20+10, Percepção 2d20+5" />
        </div>
      );
    case "defesas":
      return (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Txt label="Deslocamento" value={b.speed} onChange={(x) => set((bb) => { bb.speed = x; })} />
            <Txt label="Sentidos" value={b.senses} onChange={(x) => set((bb) => { bb.senses = x; })} />
            <Txt label="Resistências" value={b.resistances} onChange={(x) => set((bb) => { bb.resistances = x; })} />
            <Txt label="Vulnerabilidades" value={b.vulnerabilities} onChange={(x) => set((bb) => { bb.vulnerabilities = x; })} />
          </div>
          {creature && (
            <Section title="Presença perturbadora">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={b.presence.enabled} onChange={(e) => set((bb) => { bb.presence = { ...bb.presence, enabled: e.target.checked }; })} /> Possui presença perturbadora</label>
              {b.presence.enabled && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Num label="DT (vazio = estimativa)" value={b.presence.dt ?? NaN} min={5} max={60} onChange={(x) => set((bb) => { bb.presence = { ...bb.presence, dt: x }; })} />
                  <Txt label="Dano mental" value={b.presence.damage ?? ""} onChange={(x) => set((bb) => { bb.presence = { ...bb.presence, damage: x || undefined }; })} />
                  <Num label="NEX imune a partir de (%)" value={b.presence.nexImmune ?? NaN} min={5} max={99} onChange={(x) => set((bb) => { bb.presence = { ...bb.presence, nexImmune: x }; })} />
                </div>
              )}
            </Section>
          )}
          {creature && <Txt long label="Enigma de Medo" value={b.enigma} onChange={(x) => set((bb) => { bb.enigma = x; })} />}
        </div>
      );
    default:
      return null;
  }
}
