import { useCallback, useEffect, useState } from "react";
import {
    FlatList,
    Pressable,
    RefreshControl,
    StyleSheet,
    Text,
    useColorScheme,
    View,
    Alert,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { GlassView } from "expo-glass-effect";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useUserSettings } from "@/context/user-settings-context";
import {
    attachStampsToSessions,
    FeedSessionItem,
    getFollowCounts,
    getUserStudySessionsFromDb,
} from "@/lib/social";

type ProfileSessionItem = FeedSessionItem & {
    stamps?: unknown[] | null;
    stamps_count?: number | null;
};

const formatSessionDate = (isoDate: string) => {
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("es-ES", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const formatDuration = (totalSeconds: number) =>
    [
        Math.floor(totalSeconds / 3600),
        Math.floor((totalSeconds % 3600) / 60),
        totalSeconds % 60,
    ]
        .map((value) => value.toString().padStart(2, "0"))
        .join(":");

const getSessionStampsCount = (session: ProfileSessionItem): number => {
    if (Array.isArray(session.stamps)) {
        return session.stamps.length;
    }
    if (typeof session.stamps_count === "number") {
        return session.stamps_count;
    }
    return 0;
};

export default function ProfileTabScreen() {
    const colorScheme = useColorScheme();
    const insets = useSafeAreaInsets();
    const { username, isAuthenticated, profileId, logout } = useUserSettings();

    const [dbSessions, setDbSessions] = useState<ProfileSessionItem[]>([]);
    const [refreshing, setRefreshing] = useState(false);

    // seguidores y seguidos
    const [followersCount, setFollowersCount] = useState(0);
    const [followingCount, setFollowingCount] = useState(0);

    const handleOpenSocialTab = (tab: "followers" | "following") => {
        router.push({
            pathname: "/social-modal",
            params: { tab },
        });
    };

    const isDark = colorScheme === "dark";
    const textColor = isDark ? "#FFFFFF" : "#000000";
    const secondaryColor = isDark ? "#A1A1AA" : "#71717A";
    const cardBg = isDark ? "#18181B" : "#F4F4F5";
    const borderColor = isDark ? "#27272A" : "#E4E4E7";

    const displayName = username?.trim() || "Estudiante";

    const loadSessionsFromDb = useCallback(async () => {
        if (profileId === null) {
            setDbSessions([]);
            setRefreshing(false);
            return;
        }

        const activeUserId = profileId;
        setRefreshing(true);
        try {
            const rows = await getUserStudySessionsFromDb(activeUserId);
            const enrichedRows =
                typeof attachStampsToSessions === "function"
                    ? await attachStampsToSessions(rows)
                    : rows;
            setDbSessions(enrichedRows as ProfileSessionItem[]);
        } catch (err) {
            console.error("Error cargando sesiones desde BD:", err);
            setDbSessions([]);
        } finally {
            setRefreshing(false);
        }
    }, [profileId]);

    // logout

    const handleLogoutPress = () => {
        if (!isAuthenticated) return;

        Alert.alert(
            "Cerrar sesión",
            "¿Seguro que quieres cerrar la sesión actual?",
            [
                {
                    text: "Cancelar",
                    style: "cancel",
                },
                {
                    text: "Cerrar sesión",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await logout();
                        } catch (err) {
                            console.error("Error al cerrar sesión:", err);
                            Alert.alert(
                                "Error",
                                "No se pudo cerrar la sesión. Inténtalo de nuevo."
                            );
                        }
                    },
                },
            ]
        );
    };

    useEffect(() => {
        void loadSessionsFromDb();
    }, [loadSessionsFromDb]);

    const handleOpenSettings = () => {
        router.push("/settings");
    };

    const handleOpenInfoApp = () => {
        router.push("/info");
    };

    const loadFollowStats = useCallback(async () => {
        if (profileId === null) {
            setFollowersCount(0);
            setFollowingCount(0);
            return;
        }

        try {
            const counts = await getFollowCounts(profileId);
            setFollowersCount(counts.followersCount);
            setFollowingCount(counts.followingCount);
        } catch (err) {
            console.error("Error cargando seguidores/seguidos:", err);
        }
    }, [profileId]);

    useFocusEffect(
        useCallback(() => {
            void loadSessionsFromDb();
            void loadFollowStats();
        }, [loadSessionsFromDb, loadFollowStats])
    );

    const handleOpenSessionDetail = (
        item: FeedSessionItem,
        sessionNumber: number
    ) => {
        router.push({
            pathname: "/session-details",
            params: {
                id: String(item.id),
                sessionNumber: String(sessionNumber),
                sessionJson: JSON.stringify(item),
            },
        });
    };

    const renderSessionItem = ({
        item,
        index,
    }: {
        item: ProfileSessionItem;
        index: number;
    }) => {
        const subjectsList = Array.isArray(item.subjects_data)
            ? item.subjects_data
            : [];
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
        const stampsCount = getSessionStampsCount(item);

        return (
            <Pressable
                onPress={() =>
                    handleOpenSessionDetail(item, dbSessions.length - index)
                }
                style={({ pressed }) => [
                    styles.sessionCard,
                    { backgroundColor: cardBg, borderColor },
                    pressed && { opacity: 0.8 },
                ]}
            >
                <View style={styles.sessionCardInner}>
                    <View style={styles.cardHeader}>
                        <View style={styles.titleRow}>
                            <Text
                                style={[
                                    styles.sessionBadge,
                                    { color: "#5a835f" },
                                ]}
                            >
                                #{dbSessions.length - index}
                            </Text>
                            <Text
                                style={[
                                    styles.sessionTitle,
                                    { color: textColor },
                                ]}
                                numberOfLines={1}
                            >
                                {item.title}
                            </Text>
                        </View>
                        <Text
                            style={[styles.dateText, { color: secondaryColor }]}
                        >
                            {formatSessionDate(item.created_at)}
                        </Text>
                    </View>

                    {subjectsList.length > 0 && (
                        <View style={styles.subjectsRow}>
                            {subjectsList.map((subject, idx) => (
                                <View
                                    key={
                                        subject.id ||
                                        `${subject.subjectId}-${idx}`
                                    }
                                    style={[
                                        styles.subjectChip,
                                        {
                                            borderColor:
                                                subject.color || "#5a835f",
                                        },
                                    ]}
                                >
                                    <View
                                        style={[
                                            styles.subjectDot,
                                            {
                                                backgroundColor:
                                                    subject.color || "#5a835f",
                                            },
                                        ]}
                                    />
                                    <Text
                                        style={[
                                            styles.subjectChipText,
                                            { color: textColor },
                                        ]}
                                    >
                                        {subject.name}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    )}

                    <View
                        style={[
                            styles.metricsRow,
                            { borderTopColor: borderColor },
                        ]}
                    >
                        <View style={styles.metric}>
                            <MaterialIcons
                                name="schedule"
                                size={15}
                                color={secondaryColor}
                            />
                            <Text
                                style={[
                                    styles.metricValue,
                                    styles.tabular,
                                    { color: textColor },
                                ]}
                            >
                                {formatDuration(item.duration_seconds)}
                            </Text>
                        </View>

                        <View style={styles.metric}>
                            <MaterialIcons
                                name="check-circle-outline"
                                size={15}
                                color={secondaryColor}
                            />
                            <Text
                                style={[
                                    styles.metricValue,
                                    styles.tabular,
                                    { color: textColor },
                                ]}
                            >
                                {completedTopics}/{totalTopics} temas
                            </Text>
                        </View>

                        <View style={styles.metric}>
                            <MaterialIcons
                                name="verified"
                                size={15}
                                color={
                                    stampsCount > 0 ? "#5a835f" : secondaryColor
                                }
                            />
                            <Text
                                style={[
                                    styles.metricValue,
                                    styles.tabular,
                                    { color: textColor },
                                ]}
                            >
                                {stampsCount}{" "}
                                {stampsCount === 1 ? "sello" : "sellos"}
                            </Text>
                        </View>
                    </View>
                </View>
            </Pressable>
        );
    };

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: isDark ? "#000000" : "#FFFFFF",
                    paddingTop: insets.top + Spacing.three,
                },
            ]}
        >
            <View style={styles.header}>
                <View style={styles.headerTopRow}>
                    <ThemedText
                        type="title"
                        numberOfLines={1}
                        style={styles.usernameTitle}
                    >
                        {displayName}
                    </ThemedText>
                    <View style={styles.headerActions}>
                        {!isAuthenticated && (
                            <Pressable
                                onPress={() => router.push("/login")}
                                accessibilityLabel="Iniciar sesión o registrarse"
                                hitSlop={8}
                                style={({ pressed }) => [
                                    styles.authIconButton,
                                    { backgroundColor: cardBg, borderColor },
                                    pressed && {
                                        opacity: 0.75,
                                        transform: [{ scale: 0.96 }],
                                    },
                                ]}
                            >
                                <GlassView
                                    style={styles.nativeGlassButton}
                                    glassEffectStyle="regular"
                                    isInteractive
                                >
                                    <MaterialCommunityIcons
                                        name="login"
                                        size={24}
                                        color={isDark ? "#FFFFFF" : "#000000"}
                                    />
                                </GlassView>
                            </Pressable>
                        )}
                        {isAuthenticated && (
                            <Pressable
                                onPress={handleLogoutPress}
                                accessibilityLabel="Cerrar sesión"
                                hitSlop={8}
                                style={({ pressed }) => [
                                    styles.authIconButton,
                                    { backgroundColor: cardBg, borderColor },
                                    pressed && {
                                        opacity: 0.75,
                                        transform: [{ scale: 0.96 }],
                                    },
                                ]}
                            >
                                <GlassView
                                    style={styles.nativeGlassButton}
                                    glassEffectStyle="regular"
                                    isInteractive
                                >
                                    <MaterialCommunityIcons
                                        name="logout"
                                        size={24}
                                        color={isDark ? "#FFFFFF" : "#000000"}
                                    />
                                </GlassView>
                            </Pressable>
                        )}
                        <Pressable
                            onPress={handleOpenSettings}
                            accessibilityLabel="Abrir ajustes"
                        >
                            <GlassView
                                style={styles.nativeGlassButton}
                                glassEffectStyle="regular"
                                isInteractive
                            >
                                <MaterialCommunityIcons
                                    name="cog-outline"
                                    size={24}
                                    color={isDark ? "#FFFFFF" : "#000000"}
                                />
                            </GlassView>
                        </Pressable>
                    </View>
                </View>

                <ThemedText type="small" themeColor="textSecondary">
                    Sesiones realizadas ({dbSessions.length})
                </ThemedText>
            </View>

            <View style={styles.followStatsRow}>
                <Pressable
                    onPress={() => handleOpenSocialTab("followers")}
                    style={({ pressed }) => [
                        styles.followStatButton,
                        { backgroundColor: cardBg, borderColor },
                        pressed && { opacity: 0.75 },
                    ]}
                >
                    <Text
                        style={[
                            styles.followStatCount,
                            styles.tabular,
                            { color: textColor },
                        ]}
                    >
                        {followersCount}
                    </Text>
                    <Text
                        style={[
                            styles.followStatLabel,
                            { color: secondaryColor },
                        ]}
                    >
                        Seguidores
                    </Text>
                </Pressable>

                <Pressable
                    onPress={() => handleOpenSocialTab("following")}
                    style={({ pressed }) => [
                        styles.followStatButton,
                        { backgroundColor: cardBg, borderColor },
                        pressed && { opacity: 0.75 },
                    ]}
                >
                    <Text
                        style={[
                            styles.followStatCount,
                            styles.tabular,
                            { color: textColor },
                        ]}
                    >
                        {followingCount}
                    </Text>
                    <Text
                        style={[
                            styles.followStatLabel,
                            { color: secondaryColor },
                        ]}
                    >
                        Seguidos
                    </Text>
                </Pressable>
            </View>

            <FlatList
                data={dbSessions}
                keyExtractor={(item) => String(item.id)}
                renderItem={renderSessionItem}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => {
                            void loadSessionsFromDb();
                            void loadFollowStats();
                        }}
                    />
                }
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        <MaterialIcons
                            name="history"
                            size={48}
                            color={secondaryColor}
                        />
                        <Text
                            style={[styles.emptyText, { color: secondaryColor }]}
                        >
                            No hay sesiones guardadas en la base de datos
                            todavía.
                        </Text>
                    </View>
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        paddingHorizontal: Spacing.four,
        paddingBottom: Spacing.three,
        gap: 4,
    },
    headerTopRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    listContent: {
        paddingHorizontal: Spacing.four,
        paddingBottom: Spacing.six,
        gap: 12,
        flexGrow: 1,
    },
    sessionCard: {
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        padding: 14,
    },
    sessionCardInner: {
        gap: 10,
    },
    cardHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    titleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        flex: 1,
    },
    sessionBadge: {
        fontSize: 14,
        fontWeight: "700",
    },
    sessionTitle: {
        fontSize: 16,
        fontWeight: "600",
        flexShrink: 1,
    },
    dateText: {
        fontSize: 12,
    },
    subjectsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 6,
    },
    subjectChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        borderWidth: StyleSheet.hairlineWidth,
    },
    subjectDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
    },
    subjectChipText: {
        fontSize: 12,
        fontWeight: "500",
    },
    metricsRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: 10,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    metric: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    metricValue: {
        fontSize: 13,
        fontWeight: "600",
    },
    tabular: {
        fontVariant: ["tabular-nums"],
    },
    emptyState: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: Spacing.six,
        gap: 10,
    },
    emptyText: {
        fontSize: 14,
        textAlign: "center",
        maxWidth: 260,
    },
    nativeGlassButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
    },
    usernameTitle: {
        flex: 1,
        marginRight: 8,
    },
    followStatsRow: {
        paddingHorizontal: Spacing.four,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginTop: 2,
        marginBottom: Spacing.three,
    },
    followStatButton: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 9,
        paddingHorizontal: 12,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
    },
    followStatCount: {
        fontSize: 15,
        fontWeight: "700",
    },
    followStatLabel: {
        fontSize: 13,
        fontWeight: "500",
    },
    headerActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    authIconButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: StyleSheet.hairlineWidth,
        alignItems: "center",
        justifyContent: "center",
    },
});
