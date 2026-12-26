import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    Pressable,
    RefreshControl,
    StyleSheet,
    Text,
    TextInput,
    useColorScheme,
    View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { GlassView } from "expo-glass-effect";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import {
    getFollowersProfiles,
    getFollowingIds,
    getFollowingProfiles,
    searchProfiles,
    SocialProfileItem,
    toggleFollowUser,
} from "@/lib/social";
import { useUserSettings } from "@/context/user-settings-context";

type SocialTab = "search" | "following" | "followers";

function resolveProfileAvatar(profile: SocialProfileItem): string | null {
    const candidate =
        (profile as SocialProfileItem & {
            avatar?: string | null;
            avatar_url?: string | null;
        }).avatar ??
        (profile as SocialProfileItem & { avatar_url?: string | null })
            .avatar_url ??
        null;
    const trimmed = candidate?.trim();
    return trimmed ? trimmed : null;
}

function UserAvatar({
    avatarUrl,
    isDark,
    textColor,
}: {
    avatarUrl: string | null;
    isDark: boolean;
    textColor: string;
}) {
    const [loadError, setLoadError] = useState(false);

    useEffect(() => {
        setLoadError(false);
    }, [avatarUrl]);

    const showImage = Boolean(avatarUrl) && !loadError;

    return (
        <View
            style={[
                styles.avatarCircle,
                { backgroundColor: isDark ? "#3F3F46" : "#E4E4E7" },
            ]}
        >
            {showImage ? (
                <Image
                    source={{ uri: avatarUrl! }}
                    style={styles.avatarImage}
                    resizeMode="cover"
                    onError={() => setLoadError(true)}
                />
            ) : (
                <MaterialIcons name="person" size={20} color={textColor} />
            )}
        </View>
    );
}

export default function SocialModalScreen() {
    const colorScheme = useColorScheme();
    const insets = useSafeAreaInsets();
    const params = useLocalSearchParams<{ tab?: string }>();

    const initialTab: SocialTab =
        params.tab === "following" || params.tab === "followers"
            ? params.tab
            : "search";

    const [activeTab, setActiveTab] = useState<SocialTab>(initialTab);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<SocialProfileItem[]>([]);
    const [followingList, setFollowingList] = useState<SocialProfileItem[]>([]);
    const [followersList, setFollowersList] = useState<SocialProfileItem[]>([]);
    const [followingIds, setFollowingIds] = useState<Set<number>>(new Set());
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [busyUserId, setBusyUserId] = useState<number | null>(null);

    const isDark = colorScheme === "dark";
    const surfaceColor = isDark ? "#18181B" : "#FFFFFF";
    const cardBg = isDark ? "#27272A" : "#F4F4F5";
    const inputBg = isDark ? "#27272A" : "#F4F4F5";
    const borderColor = isDark ? "#3F3F46" : "#E4E4E7";
    const textColor = isDark ? "#FFFFFF" : "#000000";
    const secondaryColor = isDark ? "#A1A1AA" : "#71717A";

    const { profileId } = useUserSettings();

    useEffect(() => {
        if (
            params.tab === "following" ||
            params.tab === "followers" ||
            params.tab === "search"
        ) {
            setActiveTab(params.tab);
        }
    }, [params.tab]);

    const loadSocialData = useCallback(
        async (queryText = "", isRefresh = false) => {
            if (profileId === null) {
                setFollowingIds(new Set());
                setFollowingList([]);
                setFollowersList([]);
                setSearchResults([]);
                setLoading(false);
                setRefreshing(false);
                return;
            }

            if (isRefresh) setRefreshing(true);
            else setLoading(true);

            try {
                const [ids, following, followers, found] = await Promise.all([
                    getFollowingIds(profileId),
                    getFollowingProfiles(profileId),
                    getFollowersProfiles(profileId),
                    searchProfiles(queryText, profileId),
                ]);

                setFollowingIds(new Set(ids));
                setFollowingList(following);
                setFollowersList(followers);
                setSearchResults(
                    found.filter((profile) => Number(profile.id) !== Number(profileId))
                );
            } catch (err) {
                console.error("Error cargando datos sociales:", err);
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [profileId]
    );

    useEffect(() => {
        void loadSocialData("", false);
    }, [loadSocialData]);

    useEffect(() => {
        if (profileId === null) return;

        const timer = setTimeout(() => {
            void searchProfiles(searchQuery, profileId)
                .then((rows) =>
                    setSearchResults(
                        rows.filter((profile) => Number(profile.id) !== Number(profileId))
                    )
                )
                .catch((err) => console.error("Error buscando usuarios:", err));
        }, 200);

        return () => clearTimeout(timer);
    }, [searchQuery, profileId]);

    const handleToggleFollow = async (target: SocialProfileItem) => {
        if (
            profileId === null ||
            Number(target.id) === Number(profileId) ||
            busyUserId !== null
        ) {
            return;
        }

        const isCurrentlyFollowing = followingIds.has(target.id);
        setBusyUserId(target.id);

        try {
            const nowFollowing = await toggleFollowUser(
                profileId,
                target.id,
                isCurrentlyFollowing
            );

            setFollowingIds((prev) => {
                const next = new Set(prev);
                if (nowFollowing) next.add(target.id);
                else next.delete(target.id);
                return next;
            });

            if (nowFollowing) {
                setFollowingList((prev) => {
                    if (prev.some((p) => p.id === target.id)) return prev;
                    return [...prev, target].sort((a, b) =>
                        a.username.localeCompare(b.username, "es")
                    );
                });
            } else {
                setFollowingList((prev) => prev.filter((p) => p.id !== target.id));
            }
        } catch (err) {
            console.error("Error actualizando seguimiento:", err);
            Alert.alert(
                "Error",
                "No se pudo actualizar el estado de seguimiento."
            );
        } finally {
            setBusyUserId(null);
        }
    };

    const currentData =
        activeTab === "search"
            ? searchResults
            : activeTab === "following"
                ? followingList
                : followersList;

    const renderUserRow = ({ item }: { item: SocialProfileItem }) => {
        const isFollowing = followingIds.has(item.id);
        const isBusy = busyUserId === item.id;
        const isSelf = profileId !== null && Number(item.id) === Number(profileId);
        const avatarUrl = resolveProfileAvatar(item);

        return (
            <View style={[styles.userCard, { backgroundColor: cardBg, borderColor }]}>
                <View style={styles.userLeft}>
                    <UserAvatar
                        avatarUrl={avatarUrl}
                        isDark={isDark}
                        textColor={textColor}
                    />
                    <Text
                        style={[styles.usernameText, { color: textColor }]}
                        numberOfLines={1}
                    >
                        {item.username}
                    </Text>
                </View>

                {!isSelf && (
                    <Pressable
                        disabled={isBusy}
                        onPress={() => handleToggleFollow(item)}
                        style={({ pressed }) => [
                            styles.followButton,
                            isFollowing
                                ? {
                                    backgroundColor: "transparent",
                                    borderColor,
                                    borderWidth: 1,
                                }
                                : {
                                    backgroundColor: "#5a835f",
                                },
                            pressed && { opacity: 0.75 },
                            isBusy && { opacity: 0.5 },
                        ]}
                    >
                        {isBusy ? (
                            <ActivityIndicator
                                size="small"
                                color={isFollowing ? textColor : "#FFFFFF"}
                            />
                        ) : (
                            <Text
                                style={[
                                    styles.followButtonText,
                                    { color: isFollowing ? textColor : "#FFFFFF" },
                                ]}
                            >
                                {isFollowing ? "Siguiendo" : "Seguir"}
                            </Text>
                        )}
                    </Pressable>
                )}
            </View>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: surfaceColor }]}>
            {/* Tirador superior igual que en elegir asignatura */}
            <View style={styles.grabberWrapper}>
                <View
                    style={[
                        styles.grabber,
                        { backgroundColor: isDark ? "#52525B" : "#D4D4D8" },
                    ]}
                />
            </View>

            {/* Cabecera */}
            <View style={[styles.header, { borderBottomColor: borderColor }]}>
                <ThemedText type="subtitle">Comunidad</ThemedText>

                <Pressable
                    onPress={() => router.back()}
                    style={styles.iconButton}
                    accessibilityLabel="Cerrar"
                    hitSlop={8}
                >
                    <GlassView
                        style={styles.closeButton}
                        glassEffectStyle="regular"
                        isInteractive
                    >
                        <MaterialIcons
                            name="keyboard-arrow-down"
                            size={18}
                            color={secondaryColor}
                        />
                    </GlassView>
                </Pressable>
            </View>

            {/* Selector de pestañas: Buscar / Seguidos / Seguidores */}
            <View style={styles.tabsRow}>
                {(
                    [
                        { key: "search", label: "Buscar" },
                        { key: "following", label: `Seguidos (${followingList.length})` },
                        { key: "followers", label: `Seguidores (${followersList.length})` },
                    ] as const
                ).map((tab) => {
                    const selected = activeTab === tab.key;
                    return (
                        <Pressable
                            key={tab.key}
                            onPress={() => setActiveTab(tab.key)}
                            style={[
                                styles.tabPill,
                                {
                                    backgroundColor: selected ? cardBg : "transparent",
                                    borderColor: selected ? "#5a835f" : borderColor,
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.tabPillText,
                                    { color: selected ? textColor : secondaryColor },
                                ]}
                                numberOfLines={1}
                            >
                                {tab.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>

            {/* Buscador en pestaña Buscar */}
            {activeTab === "search" && (
                <View style={styles.searchWrapper}>
                    <View
                        style={[
                            styles.searchBox,
                            { backgroundColor: inputBg, borderColor },
                        ]}
                    >
                        <MaterialIcons name="search" size={20} color={secondaryColor} />
                        <TextInput
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            placeholder="Buscar por nombre de usuario..."
                            placeholderTextColor={secondaryColor}
                            autoCapitalize="none"
                            autoCorrect={false}
                            style={[styles.searchInput, { color: textColor }]}
                        />
                        {searchQuery.length > 0 && (
                            <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
                                <MaterialIcons
                                    name="keyboard-arrow-down"
                                    size={18}
                                    color={secondaryColor}
                                />
                            </Pressable>
                        )}
                    </View>
                </View>
            )}

            {/* Listado */}
            {loading ? (
                <View style={styles.centered}>
                    <ActivityIndicator size="large" />
                </View>
            ) : (
                <FlatList
                    data={currentData}
                    keyExtractor={(item) => String(item.id)}
                    renderItem={renderUserRow}
                    contentContainerStyle={[
                        styles.listContent,
                        { paddingBottom: Math.max(insets.bottom, 20) + Spacing.four },
                    ]}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => loadSocialData(searchQuery, true)}
                        />
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyBox}>
                            <MaterialIcons
                                name={
                                    activeTab === "search" ? "person-search" : "people-outline"
                                }
                                size={44}
                                color={secondaryColor}
                            />
                            <Text style={[styles.emptyText, { color: secondaryColor }]}>
                                {activeTab === "search"
                                    ? "No se encontraron usuarios con ese nombre."
                                    : activeTab === "following"
                                        ? "Todavía no sigues a ningún estudiante."
                                        : "Aún no tienes seguidores."}
                            </Text>
                        </View>
                    }
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    grabberWrapper: {
        alignItems: "center",
        paddingTop: 10,
        paddingBottom: 4,
    },
    grabber: {
        width: 38,
        height: 5,
        borderRadius: 3,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: Spacing.four,
        paddingVertical: Spacing.three,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    iconButton: {
        width: 36,
        height: 36,
        alignItems: "center",
        justifyContent: "center",
    },
    closeButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
    },
    tabsRow: {
        flexDirection: "row",
        paddingHorizontal: Spacing.four,
        paddingTop: Spacing.three,
        gap: 8,
    },
    tabPill: {
        flex: 1,
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    tabPillText: {
        fontSize: 12,
        fontWeight: "600",
    },
    searchWrapper: {
        paddingHorizontal: Spacing.four,
        paddingTop: Spacing.three,
    },
    searchBox: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 12,
        height: 44,
        gap: 8,
    },
    searchInput: {
        flex: 1,
        fontSize: 15,
    },
    centered: { flex: 1, alignItems: "center", justifyContent: "center" },
    listContent: {
        padding: Spacing.four,
        gap: 10,
        flexGrow: 1,
    },
    userCard: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 12,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        gap: 12,
    },
    userLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        flex: 1,
    },
    avatarCircle: {
        width: 38,
        height: 38,
        borderRadius: 19,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
    },
    avatarImage: {
        width: "100%",
        height: "100%",
    },
    usernameText: {
        fontSize: 15,
        fontWeight: "600",
        flex: 1,
    },
    followButton: {
        minWidth: 96,
        height: 36,
        paddingHorizontal: 14,
        borderRadius: 9,
        alignItems: "center",
        justifyContent: "center",
    },
    followButtonText: {
        fontSize: 13,
        fontWeight: "700",
    },
    emptyBox: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 60,
        paddingHorizontal: Spacing.four,
        gap: 10,
    },
    emptyText: {
        fontSize: 14,
        textAlign: "center",
        maxWidth: 260,
    },
});