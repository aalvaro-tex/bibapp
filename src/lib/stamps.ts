import { supabase } from "@/lib/supabase";

export type StampShapeId =
    | "classic"
    | "badge"
    | "bookmark"
    | "seal"
    | "bib"
    | "christmas";

export type StampShapeOption = {
    id: StampShapeId;
    label: string;
    isSeasonal?: boolean;
};

export type StampableSession = {
    id: number;
};

export type SessionStampItem = {
    id: number;
    session_id: number;
    stamper_id: number;
    username: string;
    stamp_shape: StampShapeId;
    created_at: string;
};

export const STAMP_SHAPES: StampShapeOption[] = [
    { id: "classic", label: "Clásico" },
    { id: "badge", label: "Insignia" },
    { id: "bookmark", label: "Marcapáginas" },
    { id: "seal", label: "Sello" },
    { id: "bib", label: "Original bib" },
    { id: "christmas", label: "Navideño", isSeasonal: true },
];

export const SEASONAL_STAMP_SHAPES: StampShapeId[] = STAMP_SHAPES
    .filter((s) => s.isSeasonal)
    .map((s) => s.id);

export function isSeasonalStampShape(shape?: StampShapeId | null): boolean {
    if (!shape) return false;
    return STAMP_SHAPES.some((s) => s.id === shape && s.isSeasonal);
}

export function normalizeStampShape(raw?: string | null): StampShapeId {
    if (raw && STAMP_SHAPES.some((s) => s.id === raw)) {
        return raw as StampShapeId;
    }
    return "classic";
}

export function getStampShapeLabel(shape?: StampShapeId | null): string {
    return STAMP_SHAPES.find((s) => s.id === shape)?.label ?? "Clásico";
}

export async function updateUserStampShape(
    profileId: number,
    stampShape: StampShapeId
): Promise<StampShapeId> {
    const { data, error } = await supabase
        .from("profiles")
        .update({ stamp_shape: stampShape })
        .eq("id", profileId)
        .select("stamp_shape")
        .single();

    if (error) throw error;
    return normalizeStampShape(data?.stamp_shape ?? stampShape);
}

export async function giveSessionStamp(
    sessionId: number,
    stamperId: number
): Promise<void> {
    const { error } = await supabase.from("session_stamps").insert({
        session_id: Number(sessionId),
        stamper_id: Number(stamperId),
    });

    if (error && error.code !== "23505") {
        throw error;
    }
}

export async function removeSessionStamp(
    sessionId: number,
    stamperId: number
): Promise<void> {
    const { error } = await supabase
        .from("session_stamps")
        .delete()
        .eq("session_id", Number(sessionId))
        .eq("stamper_id", Number(stamperId));

    if (error) throw error;
}

export async function toggleSessionStamp(
    sessionId: number,
    stamperId: number,
    currentlyStamped: boolean
): Promise<boolean> {
    if (currentlyStamped) {
        await removeSessionStamp(sessionId, stamperId);
        return false;
    }
    await giveSessionStamp(sessionId, stamperId);
    return true;
}

export async function attachStampsToSessions<T extends StampableSession>(
    sessions: T[]
): Promise<(T & { stamps: SessionStampItem[] })[]> {
    if (sessions.length === 0) return [];

    const sessionIds = Array.from(new Set(sessions.map((s) => Number(s.id))));

    const { data: stampsRows, error: stampsError } = await supabase
        .from("session_stamps")
        .select("id, session_id, stamper_id, created_at")
        .in("session_id", sessionIds)
        .order("created_at", { ascending: true });

    if (stampsError) throw stampsError;

    const rawStamps = stampsRows ?? [];
    if (rawStamps.length === 0) {
        return sessions.map((s) => ({ ...s, stamps: [] }));
    }

    const stamperIds = Array.from(new Set(rawStamps.map((st) => st.stamper_id)));

    const { data: stampersData, error: stampersError } = await supabase
        .from("profiles")
        .select("id, username, stamp_shape")
        .in("id", stamperIds);

    if (stampersError) throw stampersError;

    const stamperMap = new Map(
        (stampersData ?? []).map((p) => [
            p.id,
            {
                username: p.username ?? `Usuario #${p.id}`,
                stamp_shape: normalizeStampShape(p.stamp_shape),
            },
        ])
    );

    const stampsBySession = new Map<number, SessionStampItem[]>();

    for (const row of rawStamps) {
        const stamperInfo = stamperMap.get(row.stamper_id);
        const item: SessionStampItem = {
            id: row.id,
            session_id: row.session_id,
            stamper_id: row.stamper_id,
            username: stamperInfo?.username ?? `Usuario #${row.stamper_id}`,
            stamp_shape: stamperInfo?.stamp_shape ?? "classic",
            created_at: row.created_at,
        };

        const list = stampsBySession.get(row.session_id) ?? [];
        list.push(item);
        stampsBySession.set(row.session_id, list);
    }

    return sessions.map((session) => ({
        ...session,
        stamps: stampsBySession.get(session.id) ?? [],
    }));
}

export type UIStamp = {
    id: string | number;
    stamperId: number;
    username: string;
    shape: StampShapeId;
    xRatio?: number;
    yRatio?: number;
};

export function isStampFromUser(
    stamp: UIStamp,
    userId: number | null,
    username: string
): boolean {
    return (
        (userId !== null && stamp.stamperId === userId) ||
        stamp.username === username
    );
}

export function upsertUserStamp(
    list: UIStamp[],
    params: {
        id: string | number;
        stamperId: number;
        username: string;
        shape: StampShapeId;
        coords?: { xRatio: number; yRatio: number };
    }
): UIStamp[] {
    const filtered = list.filter(
        (s) =>
            !isStampFromUser(
                s,
                params.stamperId > 0 ? params.stamperId : null,
                params.username
            )
    );
    return [
        ...filtered,
        {
            id: params.id,
            stamperId: params.stamperId,
            username: params.username,
            shape: params.shape,
            ...(params.coords ?? {}),
        },
    ];
}

export function removeUserStamp(
    list: UIStamp[],
    userId: number | null,
    username: string
): UIStamp[] {
    return list.filter((s) => !isStampFromUser(s, userId, username));
}

export type SessionIdItem = {
    id: number;
};

export type SessionWithAttachedStamps<T extends SessionIdItem> = T & {
    stamps: SessionStampItem[];
};



export async function getFriendsStudyFeedWithStamps<T extends SessionIdItem>(
    currentUserId: number,
    fetchBaseFeed: (
        userId: number,
        options?: { includeSelf?: boolean; limit?: number }
    ) => Promise<T[]>,
    options?: { includeSelf?: boolean; limit?: number }
): Promise<SessionWithAttachedStamps<T>[]> {
    const baseFeed = await fetchBaseFeed(currentUserId, options);
    return attachStampsToSessions(baseFeed);
}

export async function getUserSessionsWithStamps(
    userId: number,
    limit = 50
) {
    const { data: sessionsData, error: sessionsError } = await supabase
        .from("study_sessions")
        .select(
            "id, user_id, title, started_at, duration_seconds, subjects_data, created_at, image_url, tagged_friend_ids"
        )
        .eq("user_id", Number(userId))
        .order("created_at", { ascending: false })
        .limit(limit);

    if (sessionsError) throw sessionsError;

    const rows = (sessionsData ?? []).map((row) => ({
        ...row,
        image_url: row.image_url ?? null,
        tagged_friend_ids: Array.isArray(row.tagged_friend_ids)
            ? row.tagged_friend_ids
            : [],
        subjects_data: Array.isArray(row.subjects_data) ? row.subjects_data : [],
        author: null,
    }));

    return attachStampsToSessions(rows);
}