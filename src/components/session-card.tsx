import { ComponentRef, useEffect, useRef, useState } from "react";
import {
    Animated,
    GestureResponderEvent,
    Image,
    Pressable,
    StyleSheet,
    Text,
    useColorScheme,
    View,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import type { FeedSessionItem } from "@/lib/social";
import type { StampShapeId } from "@/components/stamp-svg";
import {
    ScatteredSessionStamps,
    type CardStampData,
} from "./sellos-sesion-card";

const formatDurationLabel = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hrs > 0) return `${hrs}h ${mins}min`;
    return `${mins} min`;
};

const formatDateLabel = (iso: string) =>
    new Date(iso).toLocaleDateString("es-ES", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });

export type SessionCardProps = {
    item: FeedSessionItem & { image_url?: string | null };
    /** ID del perfil del usuario actual */
    currentUserId?: number | null;
    /** Nombre del usuario que otorga el sello (ej. username de useUserSettings) */
    currentUsername?: string | null;
    /** Silueta del sello Bib del usuario actual */
    currentStampShape?: StampShapeId;
    /** Sellos iniciales otorgados a esta sesión (con silueta y nombre de cada amigo) */
    initialStamps?: CardStampData[];
    /** Nombres iniciales que ya otorgaron sello (fallback si solo pasas nombres) */
    initialStampedBy?: string[];
    /** Callback opcional para persistir en backend/estado padre */
    onToggleStamp?: (item: FeedSessionItem, stamped: boolean) => void;
};

const ACCENT_COLOR = "#5a835f";
const STAMP_LABEL = "Otorgar sello";
const DOUBLE_TAP_DELAY_MS = 340;
const DOUBLE_TAP_MAX_DISTANCE = 48;
const STAMP_SIZE = 74;

function buildInitialStamps(
    initialStamps?: CardStampData[],
    initialStampedBy: string[] = [],
    defaultShape: StampShapeId = "classic"
): CardStampData[] {
    if (initialStamps && initialStamps.length > 0) {
        return initialStamps;
    }
    return initialStampedBy.map((name, idx) => ({
        id: `init-${name}-${idx}`,
        stamperId: -(idx + 1),
        username: name,
        shape: defaultShape,
    }));
}

export function SessionCard({
    item,
    currentUserId = null,
    currentUsername,
    currentStampShape = "classic",
    initialStamps,
    initialStampedBy = [],
    onToggleStamp,
}: SessionCardProps) {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === "dark";

    const stamperName = currentUsername?.trim() || "Tú";
    const stamperKeyId = currentUserId ?? -999;

    const avatarUrl = item.author?.avatar?.trim() || null;
    const [avatarLoadError, setAvatarLoadError] = useState(false);

    useEffect(() => {
        setAvatarLoadError(false);
    }, [avatarUrl]);

    const showAvatarImage = Boolean(avatarUrl) && !avatarLoadError;

    const cardRef = useRef<ComponentRef<typeof Pressable>>(null);
    const cardPagePosRef = useRef<{
        x: number;
        y: number;
        width: number;
        height: number;
    }>({
        x: 0,
        y: 0,
        width: 0,
        height: 0,
    });

    const initialSignature = JSON.stringify(
        initialStamps?.map(
            (s) =>
                `${s.stamperId}:${s.username}:${s.shape}:${s.xRatio ?? ""}:${s.yRatio ?? ""}`
        ) ?? initialStampedBy
    );

    const [stamps, setStamps] = useState<CardStampData[]>(() =>
        buildInitialStamps(initialStamps, initialStampedBy, currentStampShape)
    );
    const [lastStampedKey, setLastStampedKey] = useState<
        string | number | null
    >(null);
    const [cardLayout, setCardLayout] = useState({ width: 0, height: 0 });

    const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(
        null
    );
    const prevSignatureRef = useRef(initialSignature);
    const prevShapeRef = useRef(currentStampShape);

    const isCurrentUserStamp = (s: CardStampData) =>
        (currentUserId !== null && s.stamperId === currentUserId) ||
        s.username === stamperName;

    const getCardDimensions = () => {
        const width =
            cardLayout.width ||
            cardPagePosRef.current.width ||
            STAMP_SIZE;
        const height =
            cardLayout.height ||
            cardPagePosRef.current.height ||
            STAMP_SIZE;
        return { width, height };
    };

    const syncCardPosition = (fallback?: { width: number; height: number }) => {
        if (fallback && fallback.width > 0 && fallback.height > 0) {
            cardPagePosRef.current = {
                ...cardPagePosRef.current,
                width: fallback.width,
                height: fallback.height,
            };
            setCardLayout((prev) =>
                Math.abs(prev.width - fallback.width) > 1 ||
                    Math.abs(prev.height - fallback.height) > 1
                    ? { width: fallback.width, height: fallback.height }
                    : prev
            );
        }
        (cardRef.current as unknown as View | null)?.measureInWindow(
            (x, y, width, height) => {
                if (width > 0 && height > 0) {
                    cardPagePosRef.current = { x, y, width, height };
                    setCardLayout((prev) =>
                        Math.abs(prev.width - width) > 1 ||
                            Math.abs(prev.height - height) > 1
                            ? { width, height }
                            : prev
                    );
                }
            }
        );
    };

    useEffect(() => {
        const signatureChanged = prevSignatureRef.current !== initialSignature;
        const shapeChanged = prevShapeRef.current !== currentStampShape;

        if (!signatureChanged && !shapeChanged) return;

        prevSignatureRef.current = initialSignature;
        prevShapeRef.current = currentStampShape;

        setStamps((prev) => {
            const next = buildInitialStamps(
                initialStamps,
                initialStampedBy,
                currentStampShape
            );
            if (!signatureChanged && shapeChanged) {
                return prev.map((s) =>
                    isCurrentUserStamp(s) ? { ...s, shape: currentStampShape } : s
                );
            }
            return next;
        });
    }, [initialSignature, currentStampShape]);

    const hasStamped = stamps.some(isCurrentUserStamp);

    // Animación de estampado del botón/sello
    const stampScale = useRef(new Animated.Value(1)).current;
    const stampOpacity = useRef(new Animated.Value(1)).current;
    const stampRotate = useRef(new Animated.Value(0)).current;

    const runStampAnimation = () => {
        stampScale.setValue(0.35);
        stampOpacity.setValue(0);
        stampRotate.setValue(-10);

        Animated.parallel([
            Animated.spring(stampScale, {
                toValue: 1,
                friction: 5,
                tension: 180,
                useNativeDriver: true,
            }),
            Animated.timing(stampOpacity, {
                toValue: 1,
                duration: 180,
                useNativeDriver: true,
            }),
            Animated.spring(stampRotate, {
                toValue: 0,
                friction: 6,
                tension: 140,
                useNativeDriver: true,
            }),
        ]).start();
    };

    const cardBg = isDark ? "#18181B" : "#F4F4F5";
    const borderColor = isDark ? "#27272A" : "#E4E4E7";
    const textColor = isDark ? "#FFFFFF" : "#000000";
    const secondaryColor = isDark ? "#A1A1AA" : "#71717A";

    const upsertCurrentUserStamp = (coords?: {
        xRatio: number;
        yRatio: number;
    }) => {
        const newStampId = `stamp-${stamperKeyId}-${Date.now()}`;
        setLastStampedKey(newStampId);
        setStamps((prev) => {
            const withoutSelf = prev.filter((s) => !isCurrentUserStamp(s));
            return [
                ...withoutSelf,
                {
                    id: newStampId,
                    stamperId: stamperKeyId,
                    username: stamperName,
                    shape: currentStampShape,
                    ...(coords
                        ? { xRatio: coords.xRatio, yRatio: coords.yRatio }
                        : {}),
                },
            ];
        });
        runStampAnimation();
    };

    const handlePressStamp = () => {
        const nextStamped = !hasStamped;

        if (nextStamped) {
            upsertCurrentUserStamp();
        } else {
            setLastStampedKey(null);
            setStamps((prev) => prev.filter((s) => !isCurrentUserStamp(s)));
        }

        onToggleStamp?.(item, nextStamped);
    };

    const applyDoubleTapAt = (
        tapX: number,
        tapY: number,
        width: number,
        height: number
    ) => {
        const maxX = Math.max(1, width - STAMP_SIZE);
        const maxY = Math.max(1, height - STAMP_SIZE);

        const centeredX = tapX - STAMP_SIZE / 2;
        const centeredY = tapY - STAMP_SIZE / 2;

        const xRatio = Math.min(1, Math.max(0, centeredX / maxX));
        const yRatio = Math.min(1, Math.max(0, centeredY / maxY));

        const wasAlreadyStamped = hasStamped;
        upsertCurrentUserStamp({ xRatio, yRatio });

        if (!wasAlreadyStamped) {
            onToggleStamp?.(item, true);
        }
    };

    const handleCardPress = (event: GestureResponderEvent) => {
        const now = Date.now();
        const { pageX, pageY, locationX, locationY } = event.nativeEvent;

        const { width, height } = getCardDimensions();

        const hasWindowCoords =
            typeof pageX === "number" &&
            typeof pageY === "number" &&
            cardPagePosRef.current.width > 0 &&
            (cardPagePosRef.current.x !== 0 || cardPagePosRef.current.y !== 0);

        const tapX = hasWindowCoords
            ? pageX - cardPagePosRef.current.x
            : locationX;
        const tapY = hasWindowCoords
            ? pageY - cardPagePosRef.current.y
            : locationY;

        const prevTap = lastTapRef.current;
        lastTapRef.current = { time: now, x: tapX, y: tapY };

        const isDoubleTap =
            prevTap !== null &&
            now - prevTap.time <= DOUBLE_TAP_DELAY_MS &&
            Math.hypot(tapX - prevTap.x, tapY - prevTap.y) <=
            DOUBLE_TAP_MAX_DISTANCE;

        // Refresca la posición de la card en pantalla para el siguiente toque
        syncCardPosition();

        if (!isDoubleTap) {
            return;
        }

        lastTapRef.current = null;
        applyDoubleTapAt(tapX, tapY, width, height);
    };

    const rotateInterpolate = stampRotate.interpolate({
        inputRange: [-10, 0],
        outputRange: ["-10deg", "0deg"],
    });

    return (
        <Pressable
            ref={cardRef}
            onPress={handleCardPress}
            onLayout={(e) => {
                const { width, height } = e.nativeEvent.layout;
                if (width > 0 && height > 0) {
                    syncCardPosition({ width, height });
                }
            }}
            style={[
                styles.card,
                {
                    backgroundColor: cardBg,
                    borderBottomColor: borderColor,
                    overflow: "hidden",
                },
            ]}
        >
            <View style={styles.cardHeader}>
                <View
                    style={[
                        styles.avatarPlaceholder,
                        { backgroundColor: isDark ? "#27272A" : "#E4E4E7" },
                    ]}
                >
                    {showAvatarImage ? (
                        <Image
                            source={{ uri: avatarUrl! }}
                            style={styles.avatarImage}
                            resizeMode="cover"
                            onError={() => setAvatarLoadError(true)}
                        />
                    ) : (
                        <MaterialIcons name="person" size={20} color={textColor} />
                    )}
                </View>

                <View style={styles.headerText}>
                    <Text style={[styles.username, { color: textColor }]}>
                        {item.author?.username ?? `Usuario #${item.user_id}`}
                    </Text>
                    <Text style={[styles.meta, { color: secondaryColor }]}>
                        {formatDateLabel(item.created_at)} ·{" "}
                        {formatDurationLabel(item.duration_seconds)}
                    </Text>
                </View>
            </View>

            <Text style={[styles.sessionTitle, { color: textColor }]}>
                {item.title}
            </Text>

            {Array.isArray(item.subjects_data) && item.subjects_data.length > 0 && (
                <View style={styles.subjectsContainer}>
                    {item.subjects_data.map((subj) => (
                        <View
                            key={subj.id}
                            style={[
                                styles.subjectBlock,
                                { borderLeftColor: subj.color || ACCENT_COLOR },
                            ]}
                        >
                            <Text style={[styles.subjectTitle, { color: textColor }]}>
                                {subj.name}
                            </Text>
                            {subj.topics?.map((topic) => (
                                <View key={topic.id} style={styles.topicRow}>
                                    <MaterialIcons
                                        name={
                                            topic.completed
                                                ? "check-circle"
                                                : "radio-button-unchecked"
                                        }
                                        size={15}
                                        color={
                                            topic.completed
                                                ? subj.color || ACCENT_COLOR
                                                : secondaryColor
                                        }
                                    />
                                    <Text
                                        style={[
                                            styles.topicText,
                                            { color: secondaryColor },
                                            topic.completed && { color: textColor },
                                        ]}
                                    >
                                        {topic.name}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    ))}
                </View>
            )}

            {Boolean(item.image_url) && (
                <Image
                    source={{ uri: item.image_url! }}
                    style={[styles.sessionImage, { borderColor }]}
                    resizeMode="cover"
                />
            )}

            <View style={[styles.actionsRow, { borderTopColor: borderColor }]}>
                <Pressable
                    onPress={handlePressStamp}
                    accessibilityRole="button"
                    accessibilityState={{ selected: hasStamped }}
                    style={({ pressed }) => [
                        styles.stampButton,
                        {
                            backgroundColor: hasStamped
                                ? `${ACCENT_COLOR}22`
                                : isDark
                                    ? "#27272A"
                                    : "#E4E4E7",
                            borderColor: hasStamped ? ACCENT_COLOR : borderColor,
                        },
                        pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] },
                    ]}
                >
                    <Animated.View
                        style={{
                            transform: [
                                { scale: hasStamped ? stampScale : 1 },
                                { rotate: hasStamped ? rotateInterpolate : "0deg" },
                            ],
                        }}
                    >
                        <MaterialIcons
                            name={hasStamped ? "verified" : "approval"}
                            size={18}
                            color={hasStamped ? ACCENT_COLOR : textColor}
                        />
                    </Animated.View>
                    <Text
                        style={[
                            styles.stampLabel,
                            { color: hasStamped ? ACCENT_COLOR : textColor },
                        ]}
                    >
                        {hasStamped ? "Sello otorgado" : STAMP_LABEL}
                    </Text>
                </Pressable>
            </View>

            <ScatteredSessionStamps
                stamps={stamps}
                lastStampedKey={lastStampedKey}
                stampSize={STAMP_SIZE}
            />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        width: "100%",
        borderRadius: 0,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
        gap: 10,
    },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
    avatarPlaceholder: {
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
    headerText: { flex: 1 },
    username: { fontSize: 15, fontWeight: "700" },
    meta: { fontSize: 12 },
    sessionTitle: { fontSize: 16, fontWeight: "600" },
    subjectsContainer: { gap: 8, marginTop: 2 },
    subjectBlock: { borderLeftWidth: 3, paddingLeft: 10, gap: 4 },
    subjectTitle: { fontSize: 14, fontWeight: "600" },
    topicRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    topicText: { fontSize: 13 },
    sessionImage: {
        width: "100%",
        height: 220,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        marginTop: 2,
    },
    actionsRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: 8,
        marginTop: 2,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    stampButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 999,
        borderWidth: 1,
    },
    stampLabel: {
        fontSize: 13,
        fontWeight: "600",
    },
    stampCount: {
        fontSize: 13,
        fontWeight: "700",
    },
});