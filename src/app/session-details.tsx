import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useColorScheme,
    View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import {
    attachStampsToSessions,
    FeedSessionItem,
    getStudySessionById,
    SessionStampItem,
    SessionWithStamps,
} from "@/lib/social";
import { BibStampSvg } from "@/components/stamp-svg";
import { GlassView } from "expo-glass-effect";

type SessionDetailData = SessionWithStamps & {
    tagged_friend_ids?: number[] | null;
    tagged_friends?: { id: number; username: string }[] | null;
};

const formatDuration = (totalSeconds: number) =>
    [
        Math.floor(totalSeconds / 3600),
        Math.floor((totalSeconds % 3600) / 60),
        totalSeconds % 60,
    ]
        .map((v) => v.toString().padStart(2, "0"))
        .join(":");

const formatDate = (isoDate?: string) => {
    if (!isoDate) return "";
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("es-ES", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

async function fetchTaggedFriendUsernames(
    friendIds: number[]
): Promise<string[]> {
    const cleanIds = Array.from(
        new Set(
            friendIds
                .map((id) => Number(id))
                .filter((id) => Number.isFinite(id))
        )
    );
    if (cleanIds.length === 0) return [];

    const { data, error } = await supabase
        .from("profiles")
        .select("id, username")
        .in("id", cleanIds);

    if (error) {
        console.error("Error cargando amigos de la sesión:", error);
        return [];
    }

    const byId = new Map<number, string>();
    for (const row of data ?? []) {
        if (row.username) {
            byId.set(Number(row.id), row.username);
        }
    }

    return cleanIds
        .map((id) => byId.get(id))
        .filter((u): u is string => Boolean(u && u.trim().length > 0));
}

export default function SessionDetailScreen() {
    const colorScheme = useColorScheme();
    const insets = useSafeAreaInsets();
    const params = useLocalSearchParams<{
        id?: string;
        sessionNumber?: string;
        sessionJson?: string;
    }>();

    const initialSession: SessionDetailData | null = (() => {
        if (!params.sessionJson) return null;
        try {
            const parsed = JSON.parse(params.sessionJson) as FeedSessionItem & {
                stamps?: SessionStampItem[];
                tagged_friend_ids?: number[] | null;
                tagged_friends?: { id: number; username: string }[] | null;
            };
            return {
                ...parsed,
                stamps: Array.isArray(parsed.stamps) ? parsed.stamps : [],
            };
        } catch {
            return null;
        }
    })();

    const [session, setSession] = useState<SessionDetailData | null>(initialSession);
    const [taggedUsernames, setTaggedUsernames] = useState<string[]>(() => {
        if (!initialSession?.tagged_friends) return [];
        return initialSession.tagged_friends
            .map((f) => f.username)
            .filter(Boolean);
    });
    const [loading, setLoading] = useState(!initialSession);
    const [notFound, setNotFound] = useState(false);

    const isDark = colorScheme === "dark";
    const textColor = isDark ? "#FFFFFF" : "#000000";
    const secondaryColor = isDark ? "#A1A1AA" : "#71717A";
    const cardBg = isDark ? "#18181B" : "#F4F4F5";
    const borderColor = isDark ? "#27272A" : "#E4E4E7";

    const loadDetail = useCallback(async () => {
        if (!params.id) {
            setLoading(false);
            setNotFound(!initialSession);
            return;
        }

        if (!initialSession) {
            setLoading(true);
        }

        try {
            const fresh = (await getStudySessionById(params.id)) as
                | SessionDetailData
                | null;
            if (fresh) {
                const [withStamps] = await attachStampsToSessions([fresh]);
                const merged: SessionDetailData = {
                    ...(withStamps ?? { ...fresh, stamps: [] }),
                    tagged_friend_ids: fresh.tagged_friend_ids ?? null,
                };
                setSession(merged);
                setNotFound(false);

                if (Array.isArray(fresh.tagged_friend_ids) && fresh.tagged_friend_ids.length > 0) {
                    const names = await fetchTaggedFriendUsernames(fresh.tagged_friend_ids);
                    setTaggedUsernames(names);
                } else if (Array.isArray(initialSession?.tagged_friends)) {
                    setTaggedUsernames(
                        initialSession.tagged_friends.map((f) => f.username).filter(Boolean)
                    );
                } else {
                    setTaggedUsernames([]);
                }
            } else if (!initialSession) {
                setNotFound(true);
            }
        } catch (err) {
            console.error("Error cargando detalle de sesión:", err);
            if (!initialSession) {
                setNotFound(true);
            }
        } finally {
            setLoading(false);
        }
    }, [params.id, initialSession]);

    useEffect(() => {
        void loadDetail();
    }, [loadDetail]);

    const subjectsList = Array.isArray(session?.subjects_data)
        ? session.subjects_data
        : [];

    const stampsList = Array.isArray(session?.stamps) ? session.stamps : [];

    const totalTopics = subjectsList.reduce(
        (acc, s) => acc + (Array.isArray(s.topics) ? s.topics.length : 0),
        0
    );
    const completedTopics = subjectsList.reduce(
        (acc, s) =>
            acc +
            (Array.isArray(s.topics)
                ? s.topics.filter((t) => t.completed).length
                : 0),
        0
    );

    const authorUsername = session?.author?.username?.trim();
    const friendsLabel =
        taggedUsernames.length > 0
            ? taggedUsernames.map((u) => `@${u.replace(/^@/, "")}`).join(", ")
            : "";

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: isDark ? "#000000" : "#FFFFFF",
                    paddingTop: insets.top + Spacing.two,
                    paddingBottom: Math.max(insets.bottom, Spacing.four),
                },
            ]}
        >
            {/* Barra superior */}
            <View style={styles.topBar}>
                <Pressable
                    onPress={() => router.back()}
                    accessibilityLabel="Minimizar sesión"
                >
                    <GlassView
                        style={[styles.nativeGlassButton, { marginRight: Spacing.three }]}
                        glassEffectStyle="regular"
                        isInteractive
                    >
                        <MaterialIcons
                            name="chevron-left"
                            size={24}
                            color={isDark ? "#FFFFFF" : "#000000"}
                        />
                    </GlassView>
                </Pressable>

                <ThemedText type="subtitle" numberOfLines={1} style={styles.headerTitle}>
                    Detalle de sesión
                    {params.sessionNumber ? ` #${params.sessionNumber}` : ""}
                </ThemedText>

                <View style={styles.topSpacer} />
            </View>

            {loading ? (
                <View style={styles.centerState}>
                    <ActivityIndicator />
                </View>
            ) : notFound || !session ? (
                <View style={styles.centerState}>
                    <MaterialIcons name="event-busy" size={48} color={secondaryColor} />
                    <Text style={[styles.emptyText, { color: secondaryColor }]}>
                        No se encontró el detalle de esta sesión.
                    </Text>
                </View>
            ) : (
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Encabezado de la sesión */}
                    <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
                        <Text style={[styles.sessionTitle, { color: textColor }]}>
                            {session.title || "Sesión libre"}
                        </Text>

                        {authorUsername && (
                            <View style={styles.authorGroup}>
                                <Text style={[styles.authorText, { color: "#5a835f" }]}>
                                    @{authorUsername}
                                </Text>

                                {friendsLabel.length > 0 && (
                                    <Text style={[styles.companionsText, { color: secondaryColor }]}>
                                        con {friendsLabel}
                                    </Text>
                                )}
                            </View>
                        )}

                        <Text style={[styles.dateText, { color: secondaryColor }]}>
                            {formatDate(session.started_at || session.created_at)}
                        </Text>

                        <View style={[styles.statsRow, { borderTopColor: borderColor }]}>
                            <View style={styles.statItem}>
                                <Text style={[styles.statLabel, { color: secondaryColor }]}>
                                    Duración
                                </Text>
                                <Text
                                    style={[styles.statValue, styles.tabular, { color: textColor }]}
                                >
                                    {formatDuration(session.duration_seconds ?? 0)}
                                </Text>
                            </View>

                            <View style={styles.statItem}>
                                <Text style={[styles.statLabel, { color: secondaryColor }]}>
                                    Temas
                                </Text>
                                <Text
                                    style={[styles.statValue, styles.tabular, { color: textColor }]}
                                >
                                    {completedTopics}/{totalTopics}
                                </Text>
                            </View>

                            <View style={styles.statItem}>
                                <Text style={[styles.statLabel, { color: secondaryColor }]}>
                                    Asignaturas
                                </Text>
                                <Text
                                    style={[styles.statValue, styles.tabular, { color: textColor }]}
                                >
                                    {subjectsList.length}
                                </Text>
                            </View>
                        </View>
                    </View>

                    {/* Sellos otorgados en esta sesión */}
                    <ThemedText style={[styles.sectionHeading, { color: textColor }]}>
                        Te han otorgado {stampsList.length} sellos
                    </ThemedText>

                    <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
                        {stampsList.length === 0 ? (
                            <Text style={[styles.emptyText, { color: secondaryColor }]}>
                                Convence a tus amigos para que te sellen la sesión.
                            </Text>
                        ) : (
                            <View style={styles.stampsList}>
                                {stampsList.map((stamp, index) => (
                                    <View
                                        key={stamp.id}
                                        style={[
                                            styles.stampRow,
                                            index > 0 && {
                                                paddingTop: 8,
                                                borderTopWidth: StyleSheet.hairlineWidth,
                                                borderTopColor: borderColor,
                                            },
                                        ]}
                                    >
                                        <BibStampSvg
                                            shape={stamp.stamp_shape}
                                            size={44}
                                            username={stamp.username}
                                            showSeasonalBadge={false}
                                        />
                                        <View style={styles.stampRowInfo}>
                                            <Text
                                                style={[
                                                    styles.stampUsername,
                                                    { color: textColor },
                                                ]}
                                            >
                                                @{stamp.username}
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.stampDate,
                                                    { color: secondaryColor },
                                                ]}
                                            >
                                                {formatDate(stamp.created_at)}
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                            </View>
                        )}
                    </View>

                    {/* Asignaturas y temas */}
                    <ThemedText style={[styles.sectionHeading, { color: textColor }]}>
                        Asignaturas y temas
                    </ThemedText>

                    {subjectsList.length === 0 ? (
                        <View
                            style={[styles.card, { backgroundColor: cardBg, borderColor }]}
                        >
                            <Text style={[styles.emptyText, { color: secondaryColor }]}>
                                No se registraron asignaturas ni temas en esta sesión.
                            </Text>
                        </View>
                    ) : (
                        subjectsList.map((subject, sIdx) => {
                            const accentColor = subject.color || "#5a835f";
                            const topics = Array.isArray(subject.topics) ? subject.topics : [];

                            return (
                                <View
                                    key={subject.id || `${subject.subjectId}-${sIdx}`}
                                    style={[
                                        styles.subjectBlock,
                                        {
                                            backgroundColor: cardBg,
                                            borderColor,
                                            borderLeftColor: accentColor,
                                        },
                                    ]}
                                >
                                    <Text style={[styles.subjectName, { color: textColor }]}>
                                        {subject.name}
                                    </Text>

                                    {topics.length === 0 ? (
                                        <Text style={[styles.noTopicsText, { color: secondaryColor }]}>
                                            Sin temas añadidos
                                        </Text>
                                    ) : (
                                        <View style={styles.topicsList}>
                                            {topics.map((topic, tIdx) => (
                                                <View
                                                    key={topic.id || `${tIdx}`}
                                                    style={[
                                                        styles.topicRow,
                                                        { borderTopColor: borderColor },
                                                    ]}
                                                >
                                                    <View style={styles.topicLeft}>
                                                        {topic.type && (
                                                            <Text
                                                                style={[
                                                                    styles.topicTypeBadge,
                                                                    { color: secondaryColor },
                                                                ]}
                                                            >
                                                                {topic.type}
                                                            </Text>
                                                        )}
                                                        <Text
                                                            style={[styles.topicName, { color: textColor }]}
                                                        >
                                                            {topic.name}
                                                        </Text>
                                                    </View>

                                                    <MaterialIcons
                                                        name={
                                                            topic.completed
                                                                ? "check-circle"
                                                                : "radio-button-unchecked"
                                                        }
                                                        size={18}
                                                        color={
                                                            topic.completed ? "#5a835f" : secondaryColor
                                                        }
                                                    />
                                                </View>
                                            ))}
                                        </View>
                                    )}
                                </View>
                            );
                        })
                    )}

                    {Boolean(session.image_url) && (
                        <View>
                            <ThemedText style={[styles.sectionHeading, { color: textColor, marginBottom: Spacing.two }]}>
                                El recuerdo de esta sesión:
                            </ThemedText>
                            <View style={[styles.imageCard, { backgroundColor: cardBg, borderColor }]}>
                                <Image
                                    source={{ uri: session.image_url! }}
                                    style={styles.sessionImage}
                                    resizeMode="cover"
                                />
                            </View>
                        </View>
                    )}
                </ScrollView>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    topBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: Spacing.four,
        paddingBottom: Spacing.three,
    },
    headerTitle: { flex: 1, textAlign: "center" },
    topSpacer: { width: 40 },
    centerState: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: Spacing.four,
        gap: 10,
    },
    scrollContent: {
        paddingHorizontal: Spacing.four,
        paddingBottom: Spacing.six,
        gap: 12,
    },
    card: {
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        padding: 16,
        gap: 6,
    },
    sessionTitle: { fontSize: 20, fontWeight: "700" },
    authorGroup: { gap: 2 },
    authorText: { fontSize: 13, fontWeight: "600" },
    companionsText: { fontSize: 13, fontWeight: "500" },
    dateText: { fontSize: 13 },
    statsRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 10,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    statItem: { gap: 2 },
    statLabel: { fontSize: 12 },
    statValue: { fontSize: 15, fontWeight: "700" },
    tabular: { fontVariant: ["tabular-nums"] },
    sectionHeading: { marginTop: 4 },
    stampsList: { gap: 8 },
    stampRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    stampRowInfo: { flex: 1, gap: 2 },
    stampUsername: { fontSize: 15, fontWeight: "600" },
    stampDate: { fontSize: 12 },
    subjectBlock: {
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        borderLeftWidth: 4,
        padding: 14,
        gap: 8,
    },
    subjectName: { fontSize: 16, fontWeight: "700" },
    noTopicsText: { fontSize: 13 },
    topicsList: { gap: 6 },
    topicRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
        gap: 8,
    },
    topicLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        flex: 1,
    },
    topicTypeBadge: { fontSize: 12, fontWeight: "700" },
    topicName: { fontSize: 14, flexShrink: 1 },
    emptyText: { fontSize: 14, textAlign: "center" },
    nativeGlassButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
    },
    imageCard: {
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        overflow: "hidden",
    },
    sessionImage: {
        width: "100%",
        aspectRatio: 4 / 3,
    },
});