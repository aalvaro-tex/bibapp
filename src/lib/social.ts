import {
    attachStampsToSessions as attachStampsBase,
    getFriendsStudyFeedWithStamps as getFriendsFeedWithStampsBase,
    type SessionStampItem,
} from "@/lib/stamps";
import { supabase } from "./supabase";

export {
    getStampShapeLabel,
    getUserSessionsWithStamps,
    giveSessionStamp,
    isSeasonalStampShape,
    normalizeStampShape,
    removeSessionStamp,
    SEASONAL_STAMP_SHAPES,
    STAMP_SHAPES,
    toggleSessionStamp,
    updateUserStampShape,
    type StampShapeId,
    type StampShapeOption,
    type UIStamp,
} from "@/lib/stamps";

export type FeedSubjectTopic = {
    id: string;
    name: string;
    type?: "P" | "E" | "R" | "A";
    completed: boolean;
};

export type FeedSessionSubject = {
    id: string;
    subjectId: string;
    name: string;
    color: string;
    topics: FeedSubjectTopic[];
};

export type FeedSessionItem = {
    id: number;
    user_id: number;
    title: string;
    started_at: string;
    duration_seconds: number;
    subjects_data: FeedSessionSubject[];
    created_at: string;
    image_url?: string | null;
    tagged_friend_ids?: number[] | null;
    author: {
        id: number;
        username: string;
        avatar: string | null;
    } | null;
};

export type SaveStudySessionInput = {
    userId: number;
    title: string;
    startedAtIso: string;
    durationSeconds: number;
    subjectsData: FeedSessionSubject[];
};

export type { SessionStampItem };

export type SessionWithStamps = FeedSessionItem & {
    image_url?: string | null;
    stamps: SessionStampItem[];
};

export async function attachStampsToSessions(
    sessions: FeedSessionItem[]
): Promise<SessionWithStamps[]> {
    return attachStampsBase(sessions);
}

export async function getFriendsStudyFeedWithStamps(
    currentUserId: number,
    options?: { includeSelf?: boolean; limit?: number }
): Promise<SessionWithStamps[]> {
    return getFriendsFeedWithStampsBase(
        currentUserId,
        getFriendsStudyFeed,
        options
    );
}

export async function saveStudySessionToSupabase(
    input: SaveStudySessionInput
) {
    const payload = {
        user_id: Number(input.userId),
        title: input.title,
        started_at: input.startedAtIso,
        duration_seconds: Number(input.durationSeconds) || 0,
        subjects_data: input.subjectsData ?? [],
    };

    const { data, error } = await supabase
        .from("study_sessions")
        .insert(payload)
        .select("id, user_id, title, started_at, duration_seconds, subjects_data, created_at")
        .single();

    if (error) {
        throw error;
    }

    return data;
}

export async function followUser(followerId: number, followingId: number) {
    if (followerId === followingId) {
        throw new Error("No puedes seguirte a ti mismo.");
    }

    const { error } = await supabase
        .from("follows")
        .insert({ follower_id: followerId, following_id: followingId });

    if (error && error.code !== "23505") {
        throw error;
    }
}

export async function unfollowUser(followerId: number, followingId: number) {
    const { error } = await supabase
        .from("follows")
        .delete()
        .eq("follower_id", followerId)
        .eq("following_id", followingId);

    if (error) {
        throw error;
    }
}

export async function getFollowingIds(followerId: number): Promise<number[]> {
    const { data, error } = await supabase
        .from("follows")
        .select("following_id")
        .eq("follower_id", followerId);

    if (error) {
        throw error;
    }

    return (data ?? []).map((row) => row.following_id);
}

export async function searchProfiles(query: string, currentUserId?: number | null) {
    let req = supabase
        .from("profiles")
        .select("id, username, avatar")
        .order("username", { ascending: true })
        .limit(30);

    if (query.trim().length > 0) {
        req = req.ilike("username", `%${query.trim()}%`);
    }

    if (currentUserId !== undefined && currentUserId !== null) {
        req = req.neq("id", currentUserId);
    }

    const { data, error } = await req;
    if (error) {
        throw error;
    }

    return data ?? [];
}

export async function getFriendsStudyFeed(
    currentUserId: number,
    options?: { includeSelf?: boolean; limit?: number }
): Promise<FeedSessionItem[]> {
    const followingIds = await getFollowingIds(currentUserId);
    const targetUserIds = options?.includeSelf
        ? Array.from(new Set([currentUserId, ...followingIds]))
        : followingIds;

    if (targetUserIds.length === 0) {
        return [];
    }

    const { data: sessionsData, error: sessionsError } = await supabase
        .from("study_sessions")
        .select(
            "id, user_id, title, started_at, duration_seconds, subjects_data, created_at, image_url, tagged_friend_ids"
        )
        .in("user_id", targetUserIds)
        .order("created_at", { ascending: false })
        .limit(options?.limit ?? 30);

    if (sessionsError) {
        throw sessionsError;
    }

    const rows = sessionsData ?? [];
    const authorIds = Array.from(new Set(rows.map((r) => r.user_id)));

    const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, username, avatar")
        .in("id", authorIds);

    if (profilesError) {
        throw profilesError;
    }

    const profileMap = new Map(
        (profilesData ?? []).map((p) => [
            p.id,
            { id: p.id, username: p.username, avatar: p.avatar ?? null },
        ])
    );

    return rows.map((row) => ({
        ...row,
        image_url: row.image_url ?? null,
        tagged_friend_ids: Array.isArray(row.tagged_friend_ids)
            ? row.tagged_friend_ids
            : [],
        subjects_data: Array.isArray(row.subjects_data) ? row.subjects_data : [],
        author: profileMap.get(row.user_id) ?? null,
    }));
}

export async function ensureProfileByUsername(
    username: string,
    avatar: string | null = null
): Promise<{ id: number; username: string; avatar: string | null }> {
    const cleanUsername = username.trim() || "Estudiante";

    const { data: existing, error: selectError } = await supabase
        .from("profiles")
        .select("id, username, avatar")
        .eq("username", cleanUsername)
        .maybeSingle();

    if (selectError) {
        throw selectError;
    }

    if (existing) {
        return existing;
    }

    const { data: created, error: insertError } = await supabase
        .from("profiles")
        .insert({
            username: cleanUsername,
            avatar,
        })
        .select("id, username, avatar")
        .single();

    if (insertError) {
        throw insertError;
    }

    return created;
}

export async function getUserStudySessionsFromDb(
    userId: number
): Promise<FeedSessionItem[]> {
    const { data, error } = await supabase
        .from("study_sessions")
        .select(
            "id, user_id, title, started_at, duration_seconds, subjects_data, created_at, image_url, tagged_friend_ids"
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

    if (error) {
        throw error;
    }

    return (data ?? []).map((row) => ({
        ...row,
        image_url: row.image_url ?? null,
        tagged_friend_ids: Array.isArray(row.tagged_friend_ids)
            ? row.tagged_friend_ids
            : [],
        subjects_data: Array.isArray(row.subjects_data) ? row.subjects_data : [],
        author: null,
    }));
}

export type SocialProfileItem = {
    id: number;
    username: string;
    avatar: string | null;
};

export async function getFollowersProfiles(
    targetUserId: number
): Promise<SocialProfileItem[]> {
    const { data: followRows, error: followError } = await supabase
        .from("follows")
        .select("follower_id")
        .eq("following_id", targetUserId);

    if (followError) {
        throw followError;
    }

    const followerIds = (followRows ?? []).map((row) => row.follower_id);
    if (followerIds.length === 0) {
        return [];
    }

    const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, username, avatar")
        .in("id", followerIds)
        .order("username", { ascending: true });

    if (profilesError) {
        throw profilesError;
    }

    return (profilesData ?? []).map((p) => ({
        id: p.id,
        username: p.username,
        avatar: p.avatar ?? null,
    }));
}

export async function getFollowingProfiles(
    targetUserId: number
): Promise<SocialProfileItem[]> {
    const followingIds = await getFollowingIds(targetUserId);
    if (followingIds.length === 0) {
        return [];
    }

    const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, username, avatar")
        .in("id", followingIds)
        .order("username", { ascending: true });

    if (profilesError) {
        throw profilesError;
    }

    return (profilesData ?? []).map((p) => ({
        id: p.id,
        username: p.username,
        avatar: p.avatar ?? null,
    }));
}

export async function toggleFollowUser(
    currentUserId: number,
    targetUserId: number,
    currentlyFollowing: boolean
): Promise<boolean> {
    if (currentUserId === targetUserId) {
        return false;
    }

    if (currentlyFollowing) {
        await unfollowUser(currentUserId, targetUserId);
        return false;
    } else {
        await followUser(currentUserId, targetUserId);
        return true;
    }
}

export async function getFollowCounts(
    userId: number
): Promise<{ followersCount: number; followingCount: number }> {
    const [followersRes, followingRes] = await Promise.all([
        supabase
            .from("follows")
            .select("*", { count: "exact", head: true })
            .eq("following_id", userId),
        supabase
            .from("follows")
            .select("*", { count: "exact", head: true })
            .eq("follower_id", userId),
    ]);

    if (followersRes.error) {
        throw followersRes.error;
    }
    if (followingRes.error) {
        throw followingRes.error;
    }

    return {
        followersCount: followersRes.count ?? 0,
        followingCount: followingRes.count ?? 0,
    };
}

export type StudentProfile = {
    id: number;
    username: string;
    avatar: string | null;
    auth_user_id: string | null;
};

export type RegisterStudentInput = {
    email: string;
    password: string;
    username: string;
};

export async function registerStudent(
    input: RegisterStudentInput
): Promise<{
    profile: StudentProfile | null;
    requiresEmailConfirmation: boolean;
}> {
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanUsername = input.username.trim();

    if (!cleanEmail || !input.password || !cleanUsername) {
        throw new Error("Completa el correo, la contraseña y el nombre de usuario.");
    }

    const { data: existingUsername, error: checkError } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", cleanUsername)
        .maybeSingle();

    if (checkError) {
        throw checkError;
    }

    if (existingUsername) {
        throw new Error("Ese nombre de usuario ya está en uso.");
    }

    const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: input.password,
        options: {
            data: {
                username: cleanUsername,
            },
        },
    });

    if (error) {
        throw error;
    }

    const authUser = data.user;
    if (!authUser) {
        return { profile: null, requiresEmailConfirmation: true };
    }

    if (data.session) {
        const { data: existingProfile, error: selectProfileError } = await supabase
            .from("profiles")
            .select("id, username, avatar, auth_user_id")
            .eq("auth_user_id", authUser.id)
            .maybeSingle();

        if (selectProfileError) {
            throw selectProfileError;
        }

        if (existingProfile) {
            if (existingProfile.username !== cleanUsername) {
                const { data: updated, error: updateError } = await supabase
                    .from("profiles")
                    .update({ username: cleanUsername })
                    .eq("id", existingProfile.id)
                    .select("id, username, avatar, auth_user_id")
                    .single();

                if (!updateError && updated) {
                    return {
                        profile: {
                            id: updated.id,
                            username: updated.username,
                            avatar: updated.avatar ?? null,
                            auth_user_id: updated.auth_user_id ?? null,
                        },
                        requiresEmailConfirmation: false,
                    };
                }
            }

            return {
                profile: {
                    id: existingProfile.id,
                    username: existingProfile.username,
                    avatar: existingProfile.avatar ?? null,
                    auth_user_id: existingProfile.auth_user_id ?? null,
                },
                requiresEmailConfirmation: false,
            };
        }

        const { data: insertedProfile, error: insertError } = await supabase
            .from("profiles")
            .insert({
                auth_user_id: authUser.id,
                username: cleanUsername,
                avatar: null,
            })
            .select("id, username, avatar, auth_user_id")
            .single();

        if (insertError) {
            if (insertError.code === "23505") {
                const { data: existingAfterConflict, error: refetchError } =
                    await supabase
                        .from("profiles")
                        .select("id, username, avatar, auth_user_id")
                        .eq("auth_user_id", authUser.id)
                        .single();

                if (refetchError || !existingAfterConflict) {
                    throw refetchError ?? insertError;
                }

                if (existingAfterConflict.username !== cleanUsername) {
                    const { data: updated } = await supabase
                        .from("profiles")
                        .update({ username: cleanUsername })
                        .eq("id", existingAfterConflict.id)
                        .select("id, username, avatar, auth_user_id")
                        .single();

                    if (updated) {
                        return {
                            profile: {
                                id: updated.id,
                                username: updated.username,
                                avatar: updated.avatar ?? null,
                                auth_user_id: updated.auth_user_id ?? null,
                            },
                            requiresEmailConfirmation: false,
                        };
                    }
                }

                return {
                    profile: {
                        id: existingAfterConflict.id,
                        username: existingAfterConflict.username,
                        avatar: existingAfterConflict.avatar ?? null,
                        auth_user_id: existingAfterConflict.auth_user_id ?? null,
                    },
                    requiresEmailConfirmation: false,
                };
            }

            throw insertError;
        }

        return {
            profile: {
                id: insertedProfile.id,
                username: insertedProfile.username,
                avatar: insertedProfile.avatar ?? null,
                auth_user_id: insertedProfile.auth_user_id ?? null,
            },
            requiresEmailConfirmation: false,
        };
    }

    return { profile: null, requiresEmailConfirmation: true };
}

export async function resolveAuthenticatedProfile(
    fallbackUsername?: string
): Promise<StudentProfile | null> {
    const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

    if (sessionError) {
        throw sessionError;
    }

    const authUser = sessionData.session?.user;
    if (!authUser) {
        return null;
    }

    const { data: byAuthId, error: byAuthError } = await supabase
        .from("profiles")
        .select("id, username, avatar, auth_user_id")
        .eq("auth_user_id", authUser.id)
        .maybeSingle();

    if (byAuthError) {
        throw byAuthError;
    }

    if (byAuthId) {
        return {
            id: Number(byAuthId.id),
            username: byAuthId.username,
            avatar: byAuthId.avatar ?? null,
            auth_user_id: byAuthId.auth_user_id ?? null,
        };
    }

    const metaUsername =
        typeof authUser.user_metadata?.username === "string"
            ? authUser.user_metadata.username.trim()
            : "";
    const emailPrefix = authUser.email?.split("@")[0]?.trim() || "estudiante";
    const desiredUsername =
        metaUsername || fallbackUsername?.trim() || emailPrefix;

    const { data: inserted, error: insertError } = await supabase
        .from("profiles")
        .insert({
            auth_user_id: authUser.id,
            username: desiredUsername,
            avatar: null,
        })
        .select("id, username, avatar, auth_user_id")
        .single();

    if (insertError) {
        if (insertError.code === "23505") {
            const { data: existingAfterConflict, error: refetchError } =
                await supabase
                    .from("profiles")
                    .select("id, username, avatar, auth_user_id")
                    .eq("auth_user_id", authUser.id)
                    .single();

            if (refetchError || !existingAfterConflict) {
                throw refetchError ?? insertError;
            }

            return {
                id: Number(existingAfterConflict.id),
                username: existingAfterConflict.username,
                avatar: existingAfterConflict.avatar ?? null,
                auth_user_id: existingAfterConflict.auth_user_id ?? null,
            };
        }

        const fallbackUnique = `${desiredUsername}_${authUser.id.slice(0, 4)}`;
        const { data: retryInserted, error: retryError } = await supabase
            .from("profiles")
            .insert({
                auth_user_id: authUser.id,
                username: fallbackUnique,
                avatar: null,
            })
            .select("id, username, avatar, auth_user_id")
            .single();

        if (retryError) {
            throw retryError;
        }

        return {
            id: Number(retryInserted.id),
            username: retryInserted.username,
            avatar: retryInserted.avatar ?? null,
            auth_user_id: retryInserted.auth_user_id ?? null,
        };
    }

    return {
        id: Number(inserted.id),
        username: inserted.username,
        avatar: inserted.avatar ?? null,
        auth_user_id: inserted.auth_user_id ?? null,
    };
}

export async function signInStudent(
    email: string,
    password: string
): Promise<StudentProfile> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
        throw new Error("Introduce tu correo electrónico y contraseña.");
    }

    const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
    });

    if (error) {
        throw error;
    }

    if (!data.user) {
        throw new Error("No se pudo iniciar sesión.");
    }

    const profile = await resolveAuthenticatedProfile();
    if (!profile) {
        throw new Error("No se encontró el perfil del estudiante.");
    }

    return profile;
}

export async function signOutStudent(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    if (error) {
        throw error;
    }
}

export async function syncLocalAvatarToProfile(
    profileId: number,
    localUri: string | null
): Promise<string | null> {
    if (!localUri) return null;

    if (localUri.startsWith("http://") || localUri.startsWith("https://")) {
        await supabase
            .from("profiles")
            .update({ avatar: localUri })
            .eq("id", profileId);
        return localUri;
    }

    const response = await fetch(localUri);
    const arrayBuffer = await response.arrayBuffer();
    const filePath = `${profileId}/avatar-${Date.now()}.jpg`;

    const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, arrayBuffer, {
            contentType: "image/jpeg",
            upsert: true,
        });

    if (uploadError) {
        throw uploadError;
    }

    const { data: publicUrlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

    const publicUrl = publicUrlData.publicUrl;

    const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar: publicUrl })
        .eq("id", profileId);

    if (updateError) {
        throw updateError;
    }

    return publicUrl;
}

export async function uploadSessionImageToSupabase(
    userId: number,
    localUri: string
): Promise<string> {
    const extMatch = localUri.split(".").pop()?.toLowerCase();
    const fileExt =
        extMatch && ["jpg", "jpeg", "png", "webp"].includes(extMatch)
            ? extMatch
            : "jpg";
    const contentType =
        fileExt === "png"
            ? "image/png"
            : fileExt === "webp"
                ? "image/webp"
                : "image/jpeg";

    const filePath = `user_${userId}/${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}.${fileExt}`;

    const response = await fetch(localUri);
    const arrayBuffer = await response.arrayBuffer();

    const { error: uploadError } = await supabase.storage
        .from("session-images")
        .upload(filePath, arrayBuffer, {
            contentType,
            upsert: false,
        });

    if (uploadError) {
        throw uploadError;
    }

    const { data } = supabase.storage
        .from("session-images")
        .getPublicUrl(filePath);

    return data.publicUrl;
}

export async function updateStudySessionExtras(params: {
    userId: number;
    startedAtIso?: string;
    imageUrl?: string | null;
    taggedFriendIds: number[];
    title?: string;
    durationSeconds?: number;
    subjectsData?: unknown[];
}) {
    const {
        userId,
        startedAtIso,
        imageUrl,
        taggedFriendIds,
        title,
        durationSeconds = 0,
        subjectsData = [],
    } = params;

    const patchPayload: Record<string, unknown> = {
        tagged_friend_ids: taggedFriendIds,
    };
    if (imageUrl !== undefined) {
        patchPayload.image_url = imageUrl;
    }
    if (title !== undefined) {
        patchPayload.title = title;
    }

    let targetId: number | null = null;

    if (startedAtIso && startedAtIso.trim().length > 0) {
        const { data: exactMatches, error: exactError } = await supabase
            .from("study_sessions")
            .select("id")
            .eq("user_id", userId)
            .eq("started_at", startedAtIso)
            .order("id", { ascending: false })
            .limit(1);

        if (exactError) throw exactError;
        targetId = exactMatches?.[0]?.id ?? null;
    }

    if (targetId === null) {
        const { data: latestMatches, error: latestError } = await supabase
            .from("study_sessions")
            .select("id")
            .eq("user_id", userId)
            .order("id", { ascending: false })
            .limit(1);

        if (latestError) throw latestError;
        targetId = latestMatches?.[0]?.id ?? null;
    }

    if (targetId !== null) {
        const { data: updatedRows, error: updateError } = await supabase
            .from("study_sessions")
            .update(patchPayload)
            .eq("id", targetId)
            .select("id, user_id, title, image_url, tagged_friend_ids");

        if (updateError) throw updateError;
        return updatedRows?.[0] ?? null;
    }

    const { data: insertedRow, error: insertError } = await supabase
        .from("study_sessions")
        .insert({
            user_id: userId,
            title: title ?? "Sesión libre",
            started_at: startedAtIso || new Date().toISOString(),
            duration_seconds: durationSeconds,
            subjects_data: subjectsData,
            image_url: imageUrl ?? null,
            tagged_friend_ids: taggedFriendIds,
        })
        .select("id, user_id, title, image_url, tagged_friend_ids")
        .single();

    if (insertError) throw insertError;
    return insertedRow;
}

export type StudySessionDetailItem = FeedSessionItem & {
    image_url?: string | null;
    tagged_friend_ids?: number[] | null;
};

export async function getStudySessionById(
    sessionId: number | string
): Promise<StudySessionDetailItem | null> {
    const numericId = Number(sessionId);
    if (!Number.isFinite(numericId)) {
        return null;
    }

    const { data: sessionRow, error: sessionError } = await supabase
        .from("study_sessions")
        .select(
            "id, user_id, title, started_at, duration_seconds, subjects_data, created_at, image_url, tagged_friend_ids"
        )
        .eq("id", numericId)
        .maybeSingle();

    if (sessionError) {
        throw sessionError;
    }

    if (!sessionRow) {
        return null;
    }

    const { data: profileRow } = await supabase
        .from("profiles")
        .select("id, username, avatar")
        .eq("id", sessionRow.user_id)
        .maybeSingle();

    return {
        ...sessionRow,
        image_url: sessionRow.image_url ?? null,
        tagged_friend_ids: Array.isArray(sessionRow.tagged_friend_ids)
            ? sessionRow.tagged_friend_ids
            : [],
        subjects_data: Array.isArray(sessionRow.subjects_data)
            ? sessionRow.subjects_data
            : [],
        author: profileRow
            ? {
                id: profileRow.id,
                username: profileRow.username,
                avatar: profileRow.avatar ?? null,
            }
            : null,
    };
}