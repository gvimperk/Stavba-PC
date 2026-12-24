export type ComponentId =
  | 'cpu'
  | 'cooler'
  | 'ram'
  | 'ssd'
  | 'gpu'
  | 'psu'
  | 'monitor'
  | 'keyboard'
  | 'mouse'
  | 'power_cable';

export type SlotId =
  | 'slot_cpu'
  | 'slot_cooler'
  | 'slot_ram'
  | 'slot_ssd'
  | 'slot_gpu'
  | 'slot_psu'
  | 'port_hdmi'
  | 'port_usb1'
  | 'port_usb2'
  | 'port_ac';

export type BuildPhase = 1 | 2;

export type CameraPresetId = 'desk' | 'interior' | 'rear' | 'reset';

export interface PCComponentDef {
  id: ComponentId;
  phase: BuildPhase;
  name: string;
  abbr: string;
  targetSlot: SlotId;
  /** Komponenta, která musí být osazena dříve */
  requires?: ComponentId;
  requiresWarning?: string;
  shortRole: string;
  description: string;
  analogy: string;
  funFact: string;
  accentColor: string;
  /** Počáteční umístění na pracovním stole */
  deskPosition: [number, number, number];
  deskRotation: [number, number, number];
}

export interface SlotDef {
  id: SlotId;
  phase: BuildPhase;
  label: string;
  acceptedIds: ComponentId[];
  /** Pozice zóny cílového slotu ve světových souřadnicích */
  position: [number, number, number];
  /** Rozměry interaktivní zóny slotu */
  size: [number, number, number];
  /** Vysvětlení, proč sem nepatří jiná komponenta */
  wrongHint: Record<string, string>;
}

export const PC_COMPONENTS: PCComponentDef[] = [
  {
    id: 'cpu',
    phase: 1,
    name: 'Procesor',
    abbr: 'CPU',
    targetSlot: 'slot_cpu',
    shortRole: 'Výpočty a řízení celého PC',
    description:
      'Procesor je hlavní výpočetní jednotka počítače, která provádí instrukce všech programů a operačního systému. Každé kliknutí, spuštění hry i otevření webu projde přes miliony rychlých výpočtů za sekundu. Vkládá se opatrně do patice (socketu) na základní desce.',
    analogy: 'Mozek počítače — přemýšlí, počítá a dává pokyny ostatním součástkám.',
    funFact:
      'Moderní procesor obsahuje desítky miliard mikroskopických tranzistorů, z nichž každý je tisíckrát tenčí než lidský vlas.',
    accentColor: '#38bdf8',
    deskPosition: [-2.65, 0.02, 2.25],
    deskRotation: [0, 0.14, 0],
  },
  {
    id: 'cooler',
    phase: 1,
    name: 'Chladič procesoru',
    abbr: 'CPU Cooler',
    targetSlot: 'slot_cooler',
    requires: 'cpu',
    requiresWarning:
      'Nejdřív musíš do patice osadit procesor (CPU). Teprve přímo na něj lze nasadit chladič!',
    shortRole: 'Odvádí teplo z procesoru',
    description:
      'Při práci se procesor silně zahřívá — bez chlazení by se přehřál a počítač by se během chvilky vypnul. Měděné trubičky (heatpipes) odvádějí teplo do hustého hliníkového žebroví, které ochlazuje tichý ventilátor. Mezi chladič a CPU se nanáší tenká vrstva teplovodivé pasty.',
    analogy: 'Termoska s větrákem — odvádí horko pryč, aby se „mozek“ nezapotil a nezpomalil.',
    funFact:
      'Bez nasazeného chladiče může teplota moderního procesoru vyskočit přes 90 °C už za méně než 10 sekund po zapnutí.',
    accentColor: '#f59e0b',
    deskPosition: [-1.05, 0.02, 2.15],
    deskRotation: [0, -0.25, 0],
  },
  {
    id: 'ram',
    phase: 1,
    name: 'Operační paměť',
    abbr: 'RAM',
    targetSlot: 'slot_ram',
    shortRole: 'Rychlá dočasná paměť pro spuštěné programy',
    description:
      'Operační paměť drží data právě spuštěných programů, her a otevřených záložek prohlížeče, aby k nim měl procesor bleskový přístup. Je mnohem rychlejší než disk, ale po vypnutí počítače se její obsah vymaže. Dva moduly pracují společně ve dvoukanálovém režimu (dual-channel).',
    analogy: 'Pracovní stůl — čím je větší, tím víc otevřených sešitů a knih na něm můžeš mít najednou bez úklidu.',
    funFact:
      'První komerční paměťové moduly měly kapacitu jen několik kilobajtů — dnešní herní PC mívají milionkrát víc.',
    accentColor: '#a78bfa',
    deskPosition: [0.55, 0.02, 2.25],
    deskRotation: [0, 0.08, 0],
  },
  {
    id: 'ssd',
    phase: 1,
    name: 'SSD disk (M.2 NVMe)',
    abbr: 'SSD',
    targetSlot: 'slot_ssd',
    shortRole: 'Trvalé a velmi rychlé úložiště dat',
    description:
      'Na SSD disku jsou trvale uložená všechna tvoje data — operační systém, fotky, dokumenty i hry. Na rozdíl od operační paměti RAM si obsah pamatuje i po odpojení elektřiny. Moderní formát M.2 vypadá jako malá žvýkačka a zasouvá se přímo do základní desky bez jakýchkoli kabelů.',
    analogy: 'Knihovna nebo šuplíky — data v nich bezpečně zůstanou uložená i přes noc, když jdeš spát.',
    funFact:
      'Rychlé NVMe SSD dokáže přečíst až 7 GB dat za sekundu — celý celovečerní film v HD kvalitě by načetlo za méně než vteřinu.',
    accentColor: '#34d399',
    deskPosition: [2.05, 0.02, 2.25],
    deskRotation: [0, -0.06, 0],
  },
  {
    id: 'gpu',
    phase: 1,
    name: 'Grafická karta',
    abbr: 'GPU',
    targetSlot: 'slot_gpu',
    shortRole: 'Vykresluje obraz, 3D grafiku a hry',
    description:
      'Grafická karta má vlastní speciální čip a rychlou paměť určenou k počítání milionů pixelů na monitoru. Díky ní běží plynule 3D hry, videa ve vysokém rozlišení i tato 3D výuková aplikace. Zasouvá se vodorovně do dlouhého slotu PCIe x16 na základní desce.',
    analogy: 'Malířský ateliér — zatímco CPU řeší logiku, GPU bleskově maluje každý snímek na monitor.',
    funFact:
      'Grafický čip umí provádět tisíce jednoduchých výpočtů současně, proto se dnes využívá i pro umělou inteligenci a vědecké simulace.',
    accentColor: '#fb7185',
    deskPosition: [3.95, 0.02, 2.15],
    deskRotation: [0, -0.22, 0],
  },
  {
    id: 'psu',
    phase: 1,
    name: 'Napájecí zdroj',
    abbr: 'PSU',
    targetSlot: 'slot_psu',
    shortRole: 'Dodává bezpečné napětí všem dílům',
    description:
      'Napájecí zdroj přeměňuje nebezpečné střídavé napětí 230 V ze zásuvky na přesná a bezpečná stejnosměrná napětí (12 V, 5 V a 3,3 V), která potřebují součástky uvnitř PC. Má také ochrany proti zkratu a přepětí. Montuje se do spodní šachty skříně a kabely z něj vedou k základní desce i grafice.',
    analogy: 'Elektrárna nebo srdce — rozvádí energii přesně tam, kde je potřeba, aby nic nevyhořelo.',
    funFact:
      'Kvalitní zdroj s certifikací 80+ Gold ztrácí méně než 10 % energie na teplo, takže je tišší a šetří elektřinu.',
    accentColor: '#eab308',
    deskPosition: [5.55, 0.02, 0.55],
    deskRotation: [0, -0.35, 0],
  },
  {
    id: 'monitor',
    phase: 2,
    name: 'Monitor (HDMI kabel)',
    abbr: 'HDMI',
    targetSlot: 'port_hdmi',
    shortRole: 'Zobrazuje obraz z počítače',
    description:
      'Monitor je hlavní výstupní zařízení, na kterém vidíš všechno, co počítač vypočítá. Připojuje se digitálním kabelem HDMI (nebo DisplayPort) přímo do výstupu grafické karty vzadu na skříni — ne do základní desky, aby se využil plný výkon GPU.',
    analogy: 'Oči nebo okno do světa počítače — ukazuje ti výsledek všeho, na čem pracuješ.',
    funFact:
      'Jeden moderní HDMI kabel dokáže přenášet nejen obraz ve 4K rozlišení, ale i prostorový zvuk najednou.',
    accentColor: '#38bdf8',
    deskPosition: [-4.45, 0.02, -0.95],
    deskRotation: [0, 0.24, 0],
  },
  {
    id: 'keyboard',
    phase: 2,
    name: 'Klávesnice (USB)',
    abbr: 'USB',
    targetSlot: 'port_usb1',
    shortRole: 'Zadávání textu a příkazů',
    description:
      'Klávesnice je základní vstupní zařízení pro psaní textu, programování i ovládání her. Každé stisknutí klávesy vyšle krátký digitální signál kabelem do portu USB na zadním panelu základní desky.',
    analogy: 'Pero a zápisník — přes ně píšeš počítači, co má udělat.',
    funFact:
      'Rozložení kláves QWERTY vzniklo už v 19. století u psacích strojů proto, aby se rychlým pisatelům nezasekávala kovová raménka.',
    accentColor: '#a78bfa',
    deskPosition: [-3.95, 0.02, 0.85],
    deskRotation: [0, 0.08, 0],
  },
  {
    id: 'mouse',
    phase: 2,
    name: 'Myš (USB)',
    abbr: 'USB',
    targetSlot: 'port_usb2',
    shortRole: 'Ovládání kurzoru na obrazovce',
    description:
      'Počítačová myš sleduje pohyb ruky pomocí optického senzoru na spodní straně a převádí ho na pohyb kurzoru po monitoru. Připojuje se do druhého volného USB portu na zadním panelu základní desky.',
    analogy: 'Ukazovátko — dovoluje ti rychle ukázat a kliknout na libovolný prvek na obrazovce.',
    funFact:
      'Úplně první počítačovou myš z roku 1964 vyrobil Douglas Engelbart ze dřeva a měla uvnitř dvě kovová kolečka.',
    accentColor: '#fb7185',
    deskPosition: [-1.85, 0.02, 0.92],
    deskRotation: [0, -0.18, 0],
  },
  {
    id: 'power_cable',
    phase: 2,
    name: 'Napájecí kabel (230 V)',
    abbr: 'AC 230V',
    targetSlot: 'port_ac',
    shortRole: 'Přivádí elektřinu ze zásuvky do zdroje',
    description:
      'Bez napájecího kabelu ze zásuvky nemá počítač žádnou energii. Tříkolíková koncovka (IEC C13) se zapojuje zezadu přímo do konektoru na napájecím zdroji (PSU) ve spodní části skříně — vždy až jako poslední krok po kontrole zapojení.',
    analogy: 'Přívodní potrubí z městské elektrárny — teprve když ho zapojíš, celý dům ožije.',
    funFact:
      'Třetí kolík v zástrčce je ochranné uzemnění, které odvádí nebezpečný proud do země, pokud by došlo k poruše kovové skříně.',
    accentColor: '#eab308',
    deskPosition: [-5.65, 0.02, 1.95],
    deskRotation: [0, 0.35, 0],
  },
];

export const COMPONENT_BY_ID: Record<ComponentId, PCComponentDef> =
  PC_COMPONENTS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<ComponentId, PCComponentDef>,
  );

export const SLOTS: SlotDef[] = [
  // Fáze 1 – Vnitřek skříně
  {
    id: 'slot_cpu',
    phase: 1,
    label: 'Patice procesoru (Socket)',
    acceptedIds: ['cpu'],
    position: [0.82, 3.28, -1.62],
    size: [0.68, 0.68, 0.24],
    wrongHint: {
      cooler:
        'Nejdřív musíš do patice osadit samotný procesor (CPU). Chladič se nasazuje až přímo na něj!',
      ram: 'Toto je čtvercová patice pro procesor (CPU). Operační paměť RAM patří do dlouhých svislých slotů vpravo od patice.',
      ssd: 'Toto je patice procesoru. Plochý SSD disk (M.2) patří do vodorovného M.2 slotu pod procesorem.',
      gpu: 'Toto je patice procesoru. Grafická karta je velká a zasouvá se do dlouhého vodorovného PCIe slotu níže.',
      psu: 'Toto je patice na základní desce pro maličký procesor. Těžký napájecí zdroj patří do spodní šachty skříně.',
    },
  },
  {
    id: 'slot_cooler',
    phase: 1,
    label: 'Pozice chladiče nad CPU',
    acceptedIds: ['cooler'],
    position: [0.82, 3.28, -1.16],
    size: [0.76, 0.80, 0.62],
    wrongHint: {
      ram: 'Sem patří chladič procesoru. Paměti RAM zasuň do dvou svislých slotů vpravo vedle patice.',
      ssd: 'Sem patří chladič procesoru. SSD disk M.2 patří do plochého vodorovného slotu níže na desce.',
      gpu: 'Tady sedí chladič na procesoru. Grafická karta patří vodorovně do spodního PCIe x16 slotu.',
      psu: 'Tady se chladí procesor. Napájecí zdroj patří do samostatné spodní šachty ve skříni.',
    },
  },
  {
    id: 'slot_ram',
    phase: 1,
    label: 'Sloty operační paměti (DIMM)',
    acceptedIds: ['ram'],
    position: [1.56, 3.28, -1.52],
    size: [0.46, 1.32, 0.36],
    wrongHint: {
      cpu: 'Toto jsou úzké svislé sloty pro operační paměť RAM. Procesor patří do čtvercové patice vlevo od nich.',
      cooler: 'Tady se vkládají moduly RAM. Chladič patří přímo na procesor do čtvercové patice vlevo.',
      ssd: 'Toto jsou vysoké svislé sloty pro RAM. Malý M.2 SSD disk má vlastní vodorovný slot pod procesorem.',
      gpu: 'Sem patří štíhlé paměti RAM. Grafická karta patří do dlouhého vodorovného PCIe slotu uprostřed desky.',
      psu: 'Toto jsou sloty pro paměti RAM na základní desce. Zdroj patří do spodní šachty skříně.',
    },
  },
  {
    id: 'slot_ssd',
    phase: 1,
    label: 'M.2 slot pro SSD disk',
    acceptedIds: ['ssd'],
    position: [0.86, 2.66, -1.60],
    size: [0.96, 0.28, 0.24],
    wrongHint: {
      cpu: 'Toto je úzký M.2 slot pro SSD disk. Procesor patří do velké čtvercové patice nad ním.',
      cooler: 'Sem se vkládá plochý SSD disk. Chladič procesoru musí sedět přímo nad čtvercovou paticí CPU.',
      ram: 'Toto je vodorovný M.2 slot pro SSD disk. Operační paměť RAM patří do dlouhých svislých slotů vpravo nahoře.',
      gpu: 'Toto je krátký M.2 slot pro SSD disk. Grafická karta se zasouvá do vyztuženého dlouhého PCIe x16 slotu pod ním.',
      psu: 'Do M.2 slotu patří pouze malý SSD disk. Napájecí zdroj patří na dno skříně.',
    },
  },
  {
    id: 'slot_gpu',
    phase: 1,
    label: 'PCIe x16 slot pro grafickou kartu',
    acceptedIds: ['gpu'],
    position: [0.74, 2.12, -1.28],
    size: [2.36, 0.44, 0.72],
    wrongHint: {
      cpu: 'Toto je dlouhý PCIe x16 slot pro grafickou kartu. Procesor patří do čtvercové patice nahoře.',
      cooler: 'Toto je PCIe slot pro grafickou kartu. Chladič procesoru patří přímo nad patici CPU nahoře.',
      ram: 'Toto je PCIe slot pro grafickou kartu. Operační paměť patří do dlouhých svislých slotů vedle procesoru.',
      ssd: 'Toto je velký PCIe slot pro grafickou kartu. SSD disk M.2 patří do užšího vodorovného slotu o kousek výš.',
      psu: 'Toto je PCIe slot na základní desce. Zdroj patří do spodní oddělené šachty ve skříni.',
    },
  },
  {
    id: 'slot_psu',
    phase: 1,
    label: 'Spodní šachta pro zdroj (PSU)',
    acceptedIds: ['psu'],
    position: [0.46, 0.62, -0.92],
    size: [1.72, 0.92, 1.38],
    wrongHint: {
      cpu: 'Toto je spodní šachta pro napájecí zdroj. Procesor patří nahoru do patice na základní desce.',
      cooler: 'Sem patří napájecí zdroj. Chladič patří nahoru přímo na procesor.',
      ram: 'Toto je prostor pro zdroj. Moduly RAM zasuň do svislých slotů vedle procesoru.',
      ssd: 'Toto je šachta pro napájecí zdroj. M.2 SSD disk patří přímo na základní desku pod procesorem.',
      gpu: 'Tady sedí napájecí zdroj. Grafická karta patří o patro výš do PCIe x16 slotu na desce.',
    },
  },

  // Fáze 2 – Zadní konektory
  {
    id: 'port_hdmi',
    phase: 2,
    label: 'HDMI výstup na grafické kartě',
    acceptedIds: ['monitor'],
    position: [-0.62, 2.12, -1.16],
    size: [0.34, 0.34, 0.44],
    wrongHint: {
      keyboard:
        'Toto je obrazový výstup HDMI na grafické kartě. Klávesnici zapoj výše do modrého USB portu na základní desce.',
      mouse:
        'Toto je HDMI výstup pro monitor. Myš patří výše do volného USB portu na zadním panelu základní desky.',
      power_cable:
        'Sem se připojuje pouze monitor kabelem HDMI! Napájecí kabel 230 V patří úplně dolů do napájecího zdroje (PSU).',
    },
  },
  {
    id: 'port_usb1',
    phase: 2,
    label: 'USB port 1 na základní desce',
    acceptedIds: ['keyboard', 'mouse'],
    position: [-0.62, 3.44, -1.48],
    size: [0.32, 0.28, 0.36],
    wrongHint: {
      monitor:
        'Toto je USB port pro klávesnici nebo myš. Kabel HDMI z monitoru zapoj níže do grafické karty!',
      power_cable:
        'Pozor! Do USB portu patří jen klávesnice nebo myš. Silný kabel 230 V patří úplně dolů do zdroje (PSU).',
    },
  },
  {
    id: 'port_usb2',
    phase: 2,
    label: 'USB port 2 na základní desce',
    acceptedIds: ['keyboard', 'mouse'],
    position: [-0.62, 3.04, -1.48],
    size: [0.32, 0.28, 0.36],
    wrongHint: {
      monitor:
        'Toto je USB port pro periférie. Monitor připoj kabelem HDMI níže přímo do grafické karty!',
      power_cable:
        'Do USB portu se připojuje pouze myš nebo klávesnice. Napájecí kabel 230 V patří úplně dolů do zdroje (PSU).',
    },
  },
  {
    id: 'port_ac',
    phase: 2,
    label: 'Zásuvka 230 V na zdroji (PSU)',
    acceptedIds: ['power_cable'],
    position: [-0.62, 0.62, -0.92],
    size: [0.36, 0.44, 0.48],
    wrongHint: {
      monitor:
        'Toto je napájecí vstup 230 V do zdroje. HDMI kabel z monitoru patří do grafické karty uprostřed zadní stěny!',
      keyboard:
        'Tohle je silnoproudá zásuvka 230 V pro napájecí kabel zdroje! Klávesnici zapoj nahoře do USB portu.',
      mouse:
        'Tohle je vstup 230 V do napájecího zdroje! Myš zapoj nahoře do USB portu na základní desce.',
    },
  },
];

export const SLOT_BY_ID: Record<SlotId, SlotDef> = SLOTS.reduce(
  (acc, slot) => {
    acc[slot.id] = slot;
    return acc;
  },
  {} as Record<SlotId, SlotDef>,
);

export const TOTAL_COMPONENTS = PC_COMPONENTS.length;
export const PHASE_1_COUNT = PC_COMPONENTS.filter((c) => c.phase === 1).length;
export const PHASE_2_COUNT = PC_COMPONENTS.filter((c) => c.phase === 2).length;
