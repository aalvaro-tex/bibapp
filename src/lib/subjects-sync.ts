import { supabase } from "./supabase";
import type { LocalSubject } from "@/context/subjects-context";

export async function fetchUserSubjectsFromSupabase(
    userId: number
): Promise<LocalSubject[]> {
    const { data, error } = await supabase
        .from("user_subjects")
        .select("local_id, name, color")
        .eq("user_id", userId)
        .order("id", { ascending: true });

    if (error) throw error;

    return (data ?? []).map((row) => ({
        id: row.local_id,
        name: row.name,
        color: row.color || "#5a835f",
    }));
}

export async function upsertUserSubjectToSupabase(
    userId: number,
    subject: LocalSubject
): Promise<void> {
    const { error } = await supabase.from("user_subjects").upsert(
        {
            user_id: userId,
            local_id: subject.id,
            name: subject.name,
            color: subject.color,
            updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,local_id" }
    );

    if (error) throw error;
}

export async function deleteUserSubjectFromSupabase(
    userId: number,
    localId: string
): Promise<void> {
    const { error } = await supabase
        .from("user_subjects")
        .delete()
        .eq("user_id", userId)
        .eq("local_id", localId);

    if (error) throw error;
}

export async function syncLocalSubjectsWithSupabase(
    userId: number,
    localSubjects: LocalSubject[]
): Promise<LocalSubject[]> {
    const remoteSubjects = await fetchUserSubjectsFromSupabase(userId);
    const remoteMap = new Map(remoteSubjects.map((s) => [s.id, s]));
    const localMap = new Map(localSubjects.map((s) => [s.id, s]));

    // Subir asignaturas locales que aún no existan en Supabase (p. ej., creadas offline)
    const missingInRemote = localSubjects.filter((s) => !remoteMap.has(s.id));
    if (missingInRemote.length > 0) {
        const payload = missingInRemote.map((s) => ({
            user_id: userId,
            local_id: s.id,
            name: s.name,
            color: s.color,
            updated_at: new Date().toISOString(),
        }));
        const { error } = await supabase
            .from("user_subjects")
            .upsert(payload, { onConflict: "user_id,local_id" });
        if (error) throw error;
    }

    // Unir catálogo remoto + locales pendientes (sin perder lo creado sin conexión)
    const merged = new Map<string, LocalSubject>();
    for (const s of remoteSubjects) merged.set(s.id, s);
    for (const s of localSubjects) {
        if (!localMap.has(s.id)) continue;
        if (!merged.has(s.id)) merged.set(s.id, s);
    }

    return Array.from(merged.values());
}