import { supabase } from "@/lib/supabase";

export type ComparisonKind = "study" | "break";

export type ComparisonPhraseRow = {
    id?: number;
    kind: ComparisonKind;
    minutes: number;
    phrase: string;
    sort_order?: number;
};

const FALLBACK_BREAK_PHRASES: ComparisonPhraseRow[] = [
    { kind: "break", minutes: 0, phrase: "pestañeado y da gracias!" },
    { kind: "break", minutes: 1, phrase: "contado hasta 60!" },
    { kind: "break", minutes: 2, phrase: "echado varios polvos seguidos!" },
    { kind: "break", minutes: 3, phrase: "escuchado 'Superestrella' de Aitana!" },
    { kind: "break", minutes: 5, phrase: "preparado un café en cápsulas y volver a tu mesa!" },
    { kind: "break", minutes: 8, phrase: "esperado el ascensor de una facultad en época de exámenes!" },
    { kind: "break", minutes: 10, phrase: "ver el resumen de una jornada de LaLiga!" },
    { kind: "break", minutes: 15, phrase: "ver el descanso completo de un partido de fútbol!" },
    { kind: "break", minutes: 20, phrase: "jugar una partida completa de FC 26!" },
    { kind: "break", minutes: 25, phrase: "terminar un episodio de 'Bluey' con tu sobrino!" },
    { kind: "break", minutes: 30, phrase: "ver un episodio de 'Friends'!" },
    { kind: "break", minutes: 35, phrase: "hacer el trayecto en Cercanías entre Alcalá y Atocha!" },
    { kind: "break", minutes: 45, phrase: "ver toda la primera parte de un partido de fútbol!" },
    { kind: "break", minutes: 50, phrase: "terminar un episodio de 'Paquita Salas'!" },
    { kind: "break", minutes: 60, phrase: "hacer una sesión completa de gimnasio!" },
    { kind: "break", minutes: 75, phrase: "volar de Madrid a Barcelona!" },
    { kind: "break", minutes: 90, phrase: "ver 'Shrek' casi entera!" },
    { kind: "break", minutes: 95, phrase: "ver 'Torrente 5' completa!" },
    { kind: "break", minutes: 105, phrase: "correr una media maratón en 1h45!" },
    { kind: "break", minutes: 120, phrase: "ver un partido de fútbol completo con descanso!" },
    { kind: "break", minutes: 150, phrase: "hacer un viaje AVE de Madrid a Valencia!" },
    { kind: "break", minutes: 180, phrase: "ver 'El Señor de los Anillos: La Comunidad del Anillo' casi completa!" },
];

const FALLBACK_STUDY_PHRASES: ComparisonPhraseRow[] = [
    { kind: "study", minutes: 105, phrase: "ver Torrente 5" },
    { kind: "study", minutes: 105, phrase: "correr una media maratón" },
    { kind: "study", minutes: 75, phrase: "volar de Madrid a Barcelona" },
    { kind: "study", minutes: 1, phrase: "un tiempo muerto de baloncesto" },
];

const cache: Partial<Record<ComparisonKind, ComparisonPhraseRow[]>> = {};

export async function fetchComparisonPhrases(
    kind: ComparisonKind,
    forceRefresh = false
): Promise<ComparisonPhraseRow[]> {
    if (!forceRefresh && cache[kind]) {
        return cache[kind]!;
    }

    const fallback =
        kind === "break" ? FALLBACK_BREAK_PHRASES : FALLBACK_STUDY_PHRASES;

    try {
        const { data, error } = await supabase
            .from("comparison_phrases")
            .select("id, kind, minutes, phrase, sort_order")
            .eq("kind", kind)
            .eq("is_active", true)
            .order("minutes", { ascending: true })
            .order("sort_order", { ascending: true });

        if (error) throw error;

        const rawRows = (data ?? []) as Array<{
            id?: number;
            kind: string;
            minutes?: number | null;
            phrase?: string | null;
            sort_order?: number | null;
        }>;

        const rows: ComparisonPhraseRow[] = rawRows
            .filter(
                (r) =>
                    (r.kind === "study" || r.kind === "break") &&
                    typeof r.phrase === "string" &&
                    r.phrase.trim().length > 0
            )
            .map((r) => ({
                id: r.id,
                kind: r.kind as ComparisonKind,
                minutes: typeof r.minutes === "number" ? r.minutes : 0,
                phrase: r.phrase!.trim(),
                sort_order: r.sort_order ?? 0,
            }));

        const resolved = rows.length > 0 ? rows : fallback;
        cache[kind] = resolved;
        return resolved;
    } catch (err) {
        console.error(`Error cargando frases de ${kind} desde Supabase:`, err);
        return cache[kind] ?? fallback;
    }
}

export function pickBreakPhraseFromList(
    phrases: ComparisonPhraseRow[],
    minutes: number
): string {
    const safeMinutes = Math.max(0, Math.floor(minutes));
    if (phrases.length === 0) return "descansar un rato!";

    let bestDiff = Infinity;
    for (const item of phrases) {
        const diff = Math.abs(item.minutes - safeMinutes);
        if (diff < bestDiff) bestDiff = diff;
    }

    const closestMatches = phrases.filter(
        (item) => Math.abs(item.minutes - safeMinutes) === bestDiff
    );
    const chosen =
        closestMatches[Math.floor(Math.random() * closestMatches.length)];
    return chosen.phrase;
}

export function pickStudyPhraseFromList(
    phrases: ComparisonPhraseRow[],
    hours: number
): string {
    const pool = phrases.length > 0 ? phrases : FALLBACK_STUDY_PHRASES;
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    const safeMinutes = Math.max(1, chosen.minutes);
    const times = (hours * 60) / safeMinutes;

    const formatter = new Intl.NumberFormat("es-ES", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    });

    return `${chosen.phrase} ${formatter.format(times)} veces!`;
}