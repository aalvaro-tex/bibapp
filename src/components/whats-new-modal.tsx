import {
    ActivityIndicator,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useColorScheme,
    View,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";

export type ChangelogItem = {
    icon: keyof typeof MaterialIcons.glyphMap;
    title: string;
    description: string;
};

type WhatsNewModalProps = {
    visible: boolean;
    version: string;
    changes: ChangelogItem[];
    loading?: boolean;
    onDismiss: () => void;
};

export function WhatsNewModal({
    visible,
    version,
    changes,
    loading = false,
    onDismiss,
}: WhatsNewModalProps) {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === "dark";

    const textColor = isDark ? "#FFFFFF" : "#000000";
    const secondaryColor = isDark ? "#A1A1AA" : "#71717A";
    const cardBg = isDark ? "#18181B" : "#FFFFFF";
    const rowBg = isDark ? "#27272A" : "#F4F4F5";
    const borderColor = isDark ? "#3F3F46" : "#E4E4E7";

    return (
        <Modal
            visible={visible}
            animationType="fade"
            transparent
            onRequestClose={onDismiss}
        >
            <View style={styles.backdrop}>
                <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
                    <View style={styles.badgeRow}>
                        <View style={styles.badge}>
                            <MaterialIcons name="auto-awesome" size={16} color="#FFFFFF" />
                            <Text style={styles.badgeText}>Novedades · v{version}</Text>
                        </View>
                    </View>

                    <ThemedText type="subtitle" style={styles.title}>
                        Qué hay de nuevo en estudy
                    </ThemedText>

                    <Text style={[styles.subtitle, { color: secondaryColor }]}>
                        Estos son los cambios disponibles tras actualizar la aplicación:
                    </Text>

                    <ScrollView
                        style={styles.changesScroll}
                        contentContainerStyle={styles.changesList}
                        showsVerticalScrollIndicator={false}
                    >
                        {loading ? (
                            <View style={styles.loadingBox}>
                                <ActivityIndicator size="small" color="#5a835f" />
                                <Text style={[styles.subtitle, styles.loadingText, { color: secondaryColor }]}>
                                    Cargando novedades...
                                </Text>
                            </View>
                        ) : changes.length === 0 ? (
                            <Text style={[styles.subtitle, { color: secondaryColor }]}>
                                Se han aplicado mejoras de rendimiento y estabilidad.
                            </Text>
                        ) : (
                            changes.map((item, idx) => (
                                <View
                                    key={`${item.title}-${idx}`}
                                    style={[styles.changeRow, { backgroundColor: rowBg }]}
                                >
                                    <View style={styles.iconCircle}>
                                        <MaterialIcons name={item.icon} size={20} color="#5a835f" />
                                    </View>
                                    <View style={styles.changeTextGroup}>
                                        <Text style={[styles.changeTitle, { color: textColor }]}>
                                            {item.title}
                                        </Text>
                                        <Text style={[styles.changeDesc, { color: secondaryColor }]}>
                                            {item.description}
                                        </Text>
                                    </View>
                                </View>
                            ))
                        )}
                    </ScrollView>

                    <Pressable
                        onPress={onDismiss}
                        style={({ pressed }) => [
                            styles.ctaButton,
                            pressed && { opacity: 0.85 },
                        ]}
                    >
                        <Text style={styles.ctaText}>Entendido</Text>
                    </Pressable>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        justifyContent: "center",
        paddingHorizontal: Spacing.four,
    },
    card: {
        borderRadius: 20,
        borderWidth: StyleSheet.hairlineWidth,
        padding: Spacing.four,
        maxHeight: "82%",
    },
    badgeRow: {
        flexDirection: "row",
        marginBottom: Spacing.two,
    },
    badge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: "#5a835f",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
    },
    badgeText: {
        color: "#FFFFFF",
        fontSize: 12,
        fontWeight: "700",
    },
    title: {
        marginBottom: 4,
    },
    subtitle: {
        fontSize: 13,
        marginBottom: Spacing.three,
    },
    loadingBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 8,
    },
    loadingText: {
        marginBottom: 0,
    },
    changesScroll: {
        maxHeight: 320,
    },
    changesList: {
        gap: 10,
        paddingBottom: 4,
    },
    changeRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 12,
        padding: 12,
        borderRadius: 14,
    },
    iconCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "rgba(90, 131, 95, 0.16)",
        alignItems: "center",
        justifyContent: "center",
        marginTop: 1,
    },
    changeTextGroup: {
        flex: 1,
        gap: 2,
    },
    changeTitle: {
        fontSize: 14,
        fontWeight: "700",
    },
    changeDesc: {
        fontSize: 13,
        lineHeight: 18,
    },
    ctaButton: {
        marginTop: Spacing.four,
        height: 48,
        borderRadius: 12,
        backgroundColor: "#5a835f",
        alignItems: "center",
        justifyContent: "center",
    },
    ctaText: {
        color: "#FFFFFF",
        fontSize: 15,
        fontWeight: "600",
    },
});