import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Constants from "expo-constants";
import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useUserSettings } from "@/context/user-settings-context";
import { GlassView } from "expo-glass-effect";
import { BibWordmarkSvg } from "@/components/bib-wordmark-svg";

const APP_NAME = "bib";
const APP_VERSION = Constants.expoConfig?.version ?? "1.0.0";
const BUILD_NUMBER =
    Constants.expoConfig?.ios?.buildNumber ??
    Constants.nativeBuildVersion ??
    "1";
const SUPPORT_EMAIL = "soporte@estudy.app";
const CONTACT_CREATOR = "@aalvaro.tex";

export default function InfoScreen() {
    const insets = useSafeAreaInsets();
    const systemScheme = useColorScheme();

    let isDark = systemScheme === "dark";
    try {
        const userSettings = useUserSettings();
        isDark = userSettings.resolvedColorScheme === "dark";
    } catch {
        // Fallback al esquema del sistema si se renderiza fuera del provider
    }

    const bgColor = isDark ? "#000000" : "#FFFFFF";
    const cardBg = isDark ? "#18181B" : "#F4F4F5";
    const borderColor = isDark ? "#27272A" : "#E4E4E7";
    const textColor = isDark ? "#FFFFFF" : "#000000";
    const secondaryColor = isDark ? "#A1A1AA" : "#71717A";

    const handleOpenEmail = async () => {
        const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Consulta sobre ${APP_NAME}`)}`;
        const canOpen = await Linking.canOpenURL(url);
        if (canOpen) {
            await Linking.openURL(url);
        } else {
            Alert.alert("Contacto", `Puedes escribirnos a ${SUPPORT_EMAIL}`);
        }
    };

    const handleOpenLink = async (url: string, title: string) => {
        const canOpen = await Linking.canOpenURL(url);
        if (canOpen) {
            await Linking.openURL(url);
        } else {
            Alert.alert(title, "No se pudo abrir el enlace en este dispositivo.");
        }
    };

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: bgColor,
                    paddingTop: insets.top + Spacing.two,
                    paddingBottom: Math.max(insets.bottom, Spacing.four),
                },
            ]}
        >
            {/* Cabecera con botón volver */}
            <View style={[styles.header, { borderBottomColor: borderColor }]}>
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

                <ThemedText type="title">Sobre bib</ThemedText>

                <View style={styles.headerSpacer} />
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Identidad de la aplicación */}
                <View style={[styles.heroCard, { backgroundColor: cardBg, borderColor }]}>
                    <BibWordmarkSvg color={textColor} height={44} />
                    <Text style={[styles.appDescription, { color: secondaryColor }]}>
                        Organiza tus sesiones de estudio, controla tus descansos y sigue el progreso de tus asignaturas y temas.
                    </Text>
                </View>

                {/* Detalles técnicos */}
                <ThemedText type="small" themeColor="textSecondary" style={styles.sectionLabel}>
                    DETALLES
                </ThemedText>
                <View style={[styles.groupCard, { backgroundColor: cardBg, borderColor }]}>
                    <View style={[styles.row, { borderBottomColor: borderColor }]}>
                        <Text style={[styles.rowLabel, { color: secondaryColor }]}>Versión</Text>
                        <Text style={[styles.rowValue, { color: textColor }]}>{APP_VERSION}</Text>
                    </View>
                    <View style={[styles.row, { borderBottomColor: borderColor }]}>
                        <Text style={[styles.rowLabel, { color: secondaryColor }]}>Plataforma</Text>
                        <Text style={[styles.rowValue, { color: textColor }]}>Expo / React Native</Text>
                    </View>

                </View>

                {/* Soporte y recursos */}
                <ThemedText type="small" themeColor="textSecondary" style={styles.sectionLabel}>
                    SOPORTE Y RECURSOS
                </ThemedText>
                <View style={[styles.groupCard, { backgroundColor: cardBg, borderColor }]}>
                    <Pressable
                        onPress={() =>
                            handleOpenLink("https://www.instagram.com/aalvaro.tex", "Perfil del desarrollador")
                        }
                        style={({ pressed }) => [
                            styles.actionRow,
                            { borderBottomColor: borderColor },
                            pressed && styles.rowPressed,
                        ]}
                    >
                        <View style={styles.actionLeft}>
                            <MaterialCommunityIcons name="instagram" size={20} color="#5a835f" />
                            <View>
                                <Text style={[styles.actionTitle, { color: textColor }]}>
                                    Desarrollador
                                </Text>
                                <Text style={[styles.actionSubtitle, { color: secondaryColor }]}>
                                    @aalvaro.tex
                                </Text>
                            </View>
                        </View>
                        <MaterialIcons name="open-in-new" size={18} color={secondaryColor} />
                    </Pressable>

                    <Pressable
                        onPress={() =>
                            handleOpenLink("https://buymeacoffee.com/aalvaro.tex", "Invítame a un café")
                        }
                        style={({ pressed }) => [
                            styles.actionRow,
                            { borderBottomColor: borderColor },
                            pressed && styles.rowPressed,
                        ]}
                    >
                        <View style={styles.actionLeft}>
                            <MaterialCommunityIcons name="coffee" size={20} color="#5a835f" />
                            <View>
                                <Text style={[styles.actionTitle, { color: textColor }]}>
                                    ¡Invítame a un café!
                                </Text>
                                <Text style={[styles.actionSubtitle, { color: secondaryColor }]}>
                                    Ayuda a que la app siga siendo gratis y sin anuncios
                                </Text>
                            </View>
                        </View>
                        <MaterialIcons name="open-in-new" size={18} color={secondaryColor} />
                    </Pressable>


                    <Pressable
                        onPress={() =>
                            handleOpenLink("https://aalvaro-tex.info/bib/soporte.html", "Documentación y recursos")
                        }
                        style={({ pressed }) => [styles.actionRow, pressed && styles.rowPressed]}
                    >
                        <View style={styles.actionLeft}>
                            <MaterialIcons name="description" size={20} color="#5a835f" />
                            <View>
                                <Text style={[styles.actionTitle, { color: textColor }]}>
                                    Política de privacidad y términos
                                </Text>
                                <Text style={[styles.actionSubtitle, { color: secondaryColor }]}>
                                    Consultar información legal
                                </Text>
                            </View>
                        </View>
                        <MaterialIcons name="open-in-new" size={18} color={secondaryColor} />
                    </Pressable>
                </View>
                {/*
                <Text style={[styles.footerNote, { color: secondaryColor }]}>
                    Hecho con enfoque en sesiones de estudio productivas.
                </Text>
                */}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "flex-start",
        paddingHorizontal: Spacing.three,
        paddingBottom: Spacing.two,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    backButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: StyleSheet.hairlineWidth,
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        textAlign: "center",
    },
    headerSpacer: {
        width: 38,
    },
    pressed: {
        opacity: 0.75,
        transform: [{ scale: 0.96 }],
    },
    scrollContent: {
        padding: Spacing.three,
        gap: Spacing.two,
    },
    heroCard: {
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        padding: Spacing.four,
        alignItems: "center",
        gap: Spacing.one,
        marginBottom: Spacing.one,
    },
    nativeGlassButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
    },
    iconBadge: {
        width: 56,
        height: 56,
        borderRadius: 16,
        backgroundColor: "#5a835f",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 4,
    },
    appName: {
        fontSize: 22,
        fontWeight: "700",
    },
    appDescription: {
        fontSize: 14,
        lineHeight: 20,
        textAlign: "center",
    },
    sectionLabel: {
        marginTop: Spacing.one,
        marginLeft: 4,
        fontWeight: "600",
        letterSpacing: 0.6,
    },
    groupCard: {
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        overflow: "hidden",
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: Spacing.three,
        paddingVertical: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    rowLabel: {
        fontSize: 14,
    },
    rowValue: {
        fontSize: 14,
        fontWeight: "600",
    },
    actionRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: Spacing.three,
        paddingVertical: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    actionLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        flex: 1,
        paddingRight: 8,
    },
    actionTitle: {
        fontSize: 14,
        fontWeight: "600",
    },
    actionSubtitle: {
        fontSize: 12,
        marginTop: 2,
    },
    rowPressed: {
        opacity: 0.7,
    },
    footerNote: {
        fontSize: 12,
        textAlign: "center",
        marginTop: Spacing.three,
    },
});