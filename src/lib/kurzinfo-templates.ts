export const PRINT_MODES = ["bw", "color"] as const;
export type PrintMode = (typeof PRINT_MODES)[number];

export type KurzinfoTemplateId =
  | "bw_minimal"
  | "bw_frame"
  | "bw_rule"
  | "bw_type"
  | "bw_blocks"
  | "bw_column"
  | "bw_horizon"
  | "bw_grid"
  | "bw_ink"
  | "bw_folio"
  | "color_editorial"
  | "color_signal"
  | "color_stage"
  | "color_nord"
  | "color_studio"
  | "color_coral"
  | "color_moss"
  | "color_slate"
  | "color_sunset"
  | "color_paper";

export type KurzinfoTemplateMeta = {
  id: KurzinfoTemplateId;
  mode: PrintMode;
  label: string;
  hint: string;
};

export const KURZINFO_TEMPLATES: KurzinfoTemplateMeta[] = [
  {
    id: "bw_minimal",
    mode: "bw",
    label: "Minimal",
    hint: "Viel Weißraum, rundes SW-Porträt",
  },
  {
    id: "bw_frame",
    mode: "bw",
    label: "Rahmen",
    hint: "Doppelter Rand, Passbild mit Rahmen",
  },
  {
    id: "bw_rule",
    mode: "bw",
    label: "Linie",
    hint: "Leitlinie links, Foto bündig daran",
  },
  {
    id: "bw_type",
    mode: "bw",
    label: "Typo",
    hint: "Großer Titel, kleines Porträt darüber",
  },
  {
    id: "bw_blocks",
    mode: "bw",
    label: "Blöcke",
    hint: "Getrennte Flächen, eigener Fotoblock",
  },
  {
    id: "bw_column",
    mode: "bw",
    label: "Spalte",
    hint: "Schmale Grauleiste, offene Kanten",
  },
  {
    id: "bw_horizon",
    mode: "bw",
    label: "Horizont",
    hint: "Feine Linie unter dem Kopf",
  },
  {
    id: "bw_grid",
    mode: "bw",
    label: "Raster",
    hint: "Dezentes Raster ohne Außenrahmen",
  },
  {
    id: "bw_ink",
    mode: "bw",
    label: "Tinte",
    hint: "Starke Typo, kleiner Akzentpunkt",
  },
  {
    id: "bw_folio",
    mode: "bw",
    label: "Folio",
    hint: "Weiches Grau-Kopfband",
  },
  {
    id: "color_editorial",
    mode: "color",
    label: "Editorial",
    hint: "Ink-Kopf, Porträt mit Lime-Ring",
  },
  {
    id: "color_signal",
    mode: "color",
    label: "Signal",
    hint: "Lime-Kopf, Porträt im Balken",
  },
  {
    id: "color_stage",
    mode: "color",
    label: "Stage",
    hint: "Foto als Bühne, oranger Streifen",
  },
  {
    id: "color_nord",
    mode: "color",
    label: "Nord",
    hint: "Navy-Rahmen, ruhiges Raster",
  },
  {
    id: "color_studio",
    mode: "color",
    label: "Studio",
    hint: "Sandiger Look, Foto als Polaroid",
  },
  {
    id: "color_coral",
    mode: "color",
    label: "Koralle",
    hint: "Warmes Koralle-Band, heller Grund",
  },
  {
    id: "color_moss",
    mode: "color",
    label: "Moos",
    hint: "Gedämpftes Grün, linker Akzent",
  },
  {
    id: "color_slate",
    mode: "color",
    label: "Schiefer",
    hint: "Schieferblau, Raster ohne Rahmen",
  },
  {
    id: "color_sunset",
    mode: "color",
    label: "Sunset",
    hint: "Warmer Streifen, cremiger Grund",
  },
  {
    id: "color_paper",
    mode: "color",
    label: "Papier",
    hint: "Warmes Papier, Lime-Detail",
  },
];

export function isPrintMode(v: unknown): v is PrintMode {
  return v === "bw" || v === "color";
}

export function isKurzinfoTemplateId(v: unknown): v is KurzinfoTemplateId {
  return KURZINFO_TEMPLATES.some((t) => t.id === v);
}

export function templatesForMode(mode: PrintMode): KurzinfoTemplateMeta[] {
  return KURZINFO_TEMPLATES.filter((t) => t.mode === mode);
}

export function resolveTemplate(
  mode: unknown,
  templateId: unknown,
): { mode: PrintMode; templateId: KurzinfoTemplateId } {
  const m: PrintMode = isPrintMode(mode) ? mode : "color";
  if (isKurzinfoTemplateId(templateId)) {
    const meta = KURZINFO_TEMPLATES.find((t) => t.id === templateId)!;
    if (meta.mode === m) return { mode: m, templateId };
  }
  const fallback = templatesForMode(m)[0]!.id;
  return { mode: m, templateId: fallback };
}
