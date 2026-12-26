import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import {
    ThemePreference,
    useUserSettings,
} from "@/context/user-settings-context";
import { GlassView } from "expo-glass-effect";
import { supabase } from "@/lib/supabase";
import { normalizeStampShape, updateUserStampShape } from "@/lib/social";
import {
    BibStampSvg,
    STAMP_SHAPES,
    StampShapeId,
} from "@/components/stamp-svg";
import { GlassToast } from "@/components/ui/glass-toast";

const THEME_OPTIONS: {
    value: ThemePreference;
    label: string;
    icon: keyof typeof MaterialIcons.glyphMap;
}[] = [
        { value: "light", label: "Claro", icon: "light-mode" },
        { value: "dark", label: "Oscuro", icon: "dark-mode" },
        { value: "system", label: "Sistema", icon: "settings-brightness" },
    ];

export default function SettingsScreen() {
    const insets = useSafeAreaInsets();
    const {
        username,
        avatarUri,
        themePreference,
        resolvedColorScheme,
        profileId,
        isAuthenticated,
        updateUsername,
        updateAvatarUri,
        updateThemePreference,
        logout,
    } = useUserSettings();

    const [draftUsername, setDraftUsername] = useState(username);
    const [savedFeedback, setSavedFeedback] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const [toastKey, setToastKey] = useState(0);

    // Sello Bib
    const [stampShape, setStampShape] = useState<StampShapeId>("classic");
    const [savingStampShape, setSavingStampShape] = useState<StampShapeId | null>(
        null
    );

    const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const showToast = useCallback((message: string) => {
        setToastMessage(null);
        requestAnimationFrame(() => {
            setToastKey((prev) => prev + 1);
            setToastMessage(message);
        });
    }, []);

    useEffect(() => {
        setDraftUsername(username);
    }, [username]);

    useEffect(() => {
        return () => {
            if (feedbackTimerRef.current) {
                clearTimeout(feedbackTimerRef.current);
            }
        };
    }, []);

    const loadStampShape = useCallback(async () => {
        if (!isAuthenticated || profileId === null) {
            setStampShape("classic");
            return;
        }

        try {
            const { data, error } = await supabase
                .from("profiles")
                .select("stamp_shape")
                .eq("id", profileId)
                .maybeSingle();

            if (error) {
                throw error;
            }

            if (data?.stamp_shape) {
                setStampShape(normalizeStampShape(data.stamp_shape));
            }
        } catch (err) {
            console.error("Error cargando silueta del sello Bib en ajustes:", err);
        }
    }, [isAuthenticated, profileId]);

    useEffect(() => {
        void loadStampShape();
    }, [loadStampShape]);

    const handleSelectStampShape = async (nextShape: StampShapeId) => {
        if (savingStampShape !== null) return;

        const previousShape = stampShape;
        const shapeLabel =
            STAMP_SHAPES.find((s) => s.id === nextShape)?.label ?? "Clásico";

        setStampShape(nextShape);

        if (!isAuthenticated || profileId === null) {
            showToast(`Silueta del sello actualizada: ${shapeLabel}`);
            return;
        }

        setSavingStampShape(nextShape);
        try {
            const savedShape = await updateUserStampShape(profileId, nextShape);
            setStampShape(savedShape);
            const savedLabel =
                STAMP_SHAPES.find((s) => s.id === savedShape)?.label ??
                shapeLabel;
            showToast(`Silueta del sello actualizada: ${savedLabel}`);
        } catch (err) {
            console.error("Error guardando la silueta del sello Bib:", err);
            setStampShape(previousShape);
            Alert.alert(
                "Error",
                "No se pudo guardar la silueta del sello. Inténtalo de nuevo."
            );
        } finally {
            setSavingStampShape(null);
        }
    };

    const handleLogoutPress = () => {
        if (!isAuthenticated || isLoggingOut) return;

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
                        setIsLoggingOut(true);
                        try {
                            await logout();
                        } catch (err) {
                            console.error("Error al cerrar sesión:", err);
                            Alert.alert(
                                "Error",
                                "No se pudo cerrar la sesión. Inténtalo de nuevo."
                            );
                        } finally {
                            setIsLoggingOut(false);
                        }
                    },
                },
            ]
        );
    };

    const isDark = resolvedColorScheme === "dark";
    const bgColor = isDark ? "#000000" : "#FFFFFF";
    const cardBg = isDark ? "#18181B" : "#F4F4F5";
    const inputBg = isDark ? "#27272A" : "#FFFFFF";
    const borderColor = isDark ? "#27272A" : "#E4E4E7";
    const textColor = isDark ? "#FFFFFF" : "#000000";
    const secondaryColor = isDark ? "#A1A1AA" : "#71717A";
    const accentColor = "#5a835f";

    const hasUsernameChanged =
        draftUsername.trim().length > 0 && draftUsername.trim() !== username;

    const previewUsername =
        draftUsername.trim() || username.trim() || "estudiante";
    const activeShapeOption = STAMP_SHAPES.find((s) => s.id === stampShape);
    const activeShapeLabel = activeShapeOption?.label ?? "Clásico";
    const isActiveSeasonal = Boolean(activeShapeOption?.isSeasonal);

    const handlePickImage = async () => {
        const permission =
            await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (!permission.granted) {
            Alert.alert(
                "Permiso necesario",
                "Concede acceso a tu galería para poder elegir una foto de perfil."
            );
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
        });

        if (!result.canceled && result.assets[0]?.uri) {
            const hadAvatar = Boolean(avatarUri);
            await updateAvatarUri(result.assets[0].uri);
            showToast(
                hadAvatar
                    ? "Foto de perfil actualizada"
                    : "Foto de perfil guardada"
            );
        }
    };

    const handleRemoveImage = () => {
        Alert.alert(
            "Eliminar foto de perfil",
            "¿Quieres quitar tu imagen de perfil actual?",
            [
                { text: "Cancelar", style: "cancel" },
                {
                    text: "Eliminar",
                    style: "destructive",
                    onPress: async () => {
                        await updateAvatarUri(null);
                        showToast("Foto de perfil eliminada");
                    },
                },
            ]
        );
    };

    const handleSaveUsername = async () => {
        if (!hasUsernameChanged) return;
        const trimmed = draftUsername.trim();
        await updateUsername(trimmed);
        setSavedFeedback(true);
        showToast(`Nombre de usuario actualizado a @${trimmed}`);
        if (feedbackTimerRef.current) {
            clearTimeout(feedbackTimerRef.current);
        }
        feedbackTimerRef.current = setTimeout(() => setSavedFeedback(false), 2000);
    };

    const handleSelectTheme = async (option: (typeof THEME_OPTIONS)[number]) => {
        await updateThemePreference(option.value);
        showToast(`Tema cambiado a ${option.label}`);
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={[styles.container, { backgroundColor: bgColor }]}
        >
            <GlassToast
                key={toastKey}
                visible={toastMessage !== null}
                message={toastMessage ?? ""}
                onHide={() => setToastMessage(null)}
            />

            {/* Cabecera */}
            <View
                style={[
                    styles.header,
                    {
                        paddingTop: insets.top + Spacing.three,
                        borderBottomColor: borderColor,
                    },
                ]}
            >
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
                <ThemedText type="title">Ajustes</ThemedText>
            </View>

            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingBottom: Math.max(insets.bottom, 24) + Spacing.four },
                ]}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                {/* Sección: Imagen de perfil */}
                <View
                    style={[
                        styles.sectionCard,
                        { backgroundColor: cardBg, borderColor },
                    ]}
                >
                    <Text style={[styles.sectionTitle, { color: secondaryColor }]}>
                        Imagen de perfil
                    </Text>

                    <View style={styles.avatarRow}>
                        <Pressable
                            onPress={handlePickImage}
                            accessibilityLabel="Cambiar imagen de perfil"
                            style={({ pressed }) => [
                                styles.avatarWrapper,
                                { borderColor },
                                pressed && styles.pressed,
                            ]}
                        >
                            {avatarUri ? (
                                <Image
                                    source={{ uri: avatarUri }}
                                    style={styles.avatarImage}
                                />
                            ) : (
                                <View
                                    style={[
                                        styles.avatarPlaceholder,
                                        {
                                            backgroundColor: isDark
                                                ? "#27272A"
                                                : "#E4E4E7",
                                        },
                                    ]}
                                >
                                    <MaterialIcons
                                        name="person"
                                        size={44}
                                        color={secondaryColor}
                                    />
                                </View>
                            )}

                            <View style={styles.cameraBadge}>
                                <MaterialIcons
                                    name="photo-camera"
                                    size={15}
                                    color="#FFFFFF"
                                />
                            </View>
                        </Pressable>

                        <View style={styles.avatarActions}>
                            <Pressable
                                onPress={handlePickImage}
                                style={({ pressed }) => [
                                    styles.secondaryActionButton,
                                    {
                                        backgroundColor: inputBg,
                                        borderColor,
                                    },
                                    pressed && styles.pressed,
                                ]}
                            >
                                <MaterialIcons
                                    name="photo-library"
                                    size={18}
                                    color={textColor}
                                />
                                <Text
                                    style={[
                                        styles.secondaryActionText,
                                        { color: textColor },
                                    ]}
                                >
                                    {avatarUri
                                        ? "Cambiar foto"
                                        : "Subir desde galería"}
                                </Text>
                            </Pressable>

                            {avatarUri && (
                                <Pressable
                                    onPress={handleRemoveImage}
                                    style={({ pressed }) => [
                                        styles.removePhotoButton,
                                        pressed && styles.pressed,
                                    ]}
                                >
                                    <Text style={styles.removePhotoText}>
                                        Eliminar foto
                                    </Text>
                                </Pressable>
                            )}
                        </View>
                    </View>
                </View>

                {/* Sección: Nombre de usuario */}
                <View
                    style={[
                        styles.sectionCard,
                        { backgroundColor: cardBg, borderColor },
                    ]}
                >
                    <Text style={[styles.sectionTitle, { color: secondaryColor }]}>
                        Nombre de usuario
                    </Text>

                    <TextInput
                        value={draftUsername}
                        onChangeText={setDraftUsername}
                        placeholder="Tu nombre de usuario"
                        placeholderTextColor={secondaryColor}
                        maxLength={30}
                        returnKeyType="done"
                        onSubmitEditing={handleSaveUsername}
                        style={[
                            styles.input,
                            {
                                backgroundColor: inputBg,
                                color: textColor,
                                borderColor,
                            },
                        ]}
                    />

                    <Pressable
                        disabled={!hasUsernameChanged}
                        onPress={handleSaveUsername}
                        style={[
                            styles.savePressable,
                            !hasUsernameChanged && { opacity: 0.45 },
                        ]}
                    >
                        {({ pressed }) => (
                            <LinearGradient
                                colors={
                                    pressed
                                        ? ["#151519", "#3f5e43"]
                                        : ["#1d1d23", "#5a835f"]
                                }
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={styles.saveButton}
                            >
                                <MaterialIcons
                                    name={savedFeedback ? "check" : "save"}
                                    size={18}
                                    color="#FFFFFF"
                                />
                                <Text style={styles.saveButtonText}>
                                    {savedFeedback
                                        ? "Nombre guardado"
                                        : "Guardar nombre"}
                                </Text>
                            </LinearGradient>
                        )}
                    </Pressable>
                </View>

                {/* Sección: Sello Bib (solo con sesión iniciada) */}
                {isAuthenticated && profileId !== null && (
                    <View
                        style={[
                            styles.sectionCard,
                            { backgroundColor: cardBg, borderColor },
                        ]}
                    >
                        <View style={styles.stampSectionHeader}>
                            <Text style={[styles.sectionTitle, { color: secondaryColor }]}>
                                Sello Bib
                            </Text>
                            {savingStampShape !== null && (
                                <ActivityIndicator size="small" color={accentColor} />
                            )}
                        </View>

                        <View
                            style={[
                                styles.stampPreviewBox,
                                { backgroundColor: inputBg, borderColor },
                            ]}
                        >
                            <BibStampSvg
                                username={previewUsername}
                                shape={stampShape}
                                size={104}
                                accentColor={accentColor}
                                showSeasonalBadge={false}
                            />
                            <View style={styles.stampPreviewMeta}>
                                <Text
                                    style={[
                                        styles.stampPreviewCaption,
                                        { color: secondaryColor },
                                    ]}
                                >
                                    Silueta seleccionada
                                </Text>
                                <Text
                                    style={[
                                        styles.stampPreviewTitle,
                                        { color: textColor },
                                    ]}
                                >
                                    {activeShapeLabel}
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    style={[
                                        styles.stampPreviewHandle,
                                        { color: accentColor },
                                    ]}
                                >
                                    {previewUsername.startsWith("@")
                                        ? previewUsername
                                        : `@${previewUsername}`}
                                </Text>
                            </View>
                        </View>

                        {isActiveSeasonal && (
                            <View style={styles.limitedTimeRow}>
                                <MaterialCommunityIcons
                                    name="clock-time-eight-outline"
                                    size={16}
                                    color={accentColor}
                                />
                                <Text
                                    style={[
                                        styles.limitedTimeText,
                                        { color: secondaryColor },
                                    ]}
                                >
                                    Disponible por tiempo limitado
                                </Text>
                            </View>
                        )}

                        <View style={styles.stampShapesGrid}>
                            {STAMP_SHAPES.map((option) => {
                                const isSelected = option.id === stampShape;
                                const isSavingThis = savingStampShape === option.id;

                                return (
                                    <Pressable
                                        key={option.id}
                                        onPress={() => void handleSelectStampShape(option.id)}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: isSelected }}
                                        accessibilityLabel={`Seleccionar silueta ${option.label}`}
                                        style={({ pressed }) => [
                                            styles.stampShapeCard,
                                            {
                                                backgroundColor: inputBg,
                                                borderColor: isSelected ? accentColor : borderColor,
                                            },
                                            isSelected && styles.themeOptionSelected,
                                            pressed && styles.pressed,
                                        ]}
                                    >
                                        {Boolean(option.isSeasonal) && (
                                            <View
                                                style={styles.seasonalClockBadge}
                                                pointerEvents="none"
                                            >
                                                <MaterialCommunityIcons
                                                    name="clock-time-eight-outline"
                                                    size={24}
                                                    color={accentColor}
                                                />
                                            </View>
                                        )}

                                        <BibStampSvg
                                            username={previewUsername}
                                            shape={option.id}
                                            size={64}
                                            accentColor={accentColor}
                                            showSeasonalBadge={false}
                                        />
                                        <Text
                                            numberOfLines={1}
                                            style={[
                                                styles.stampShapeLabel,
                                                {
                                                    color: isSelected ? accentColor : textColor,
                                                },
                                            ]}
                                        >
                                            {isSavingThis ? "Guardando…" : option.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                    </View>
                )}

                {/* Sección: Apariencia / Tema */}
                <View
                    style={[
                        styles.sectionCard,
                        { backgroundColor: cardBg, borderColor },
                    ]}
                >
                    <Text style={[styles.sectionTitle, { color: secondaryColor }]}>
                        Tema de la aplicación
                    </Text>

                    <View style={styles.themeOptionsRow}>
                        {THEME_OPTIONS.map((option) => {
                            const isSelected = themePreference === option.value;
                            return (
                                <Pressable
                                    key={option.value}
                                    onPress={() => void handleSelectTheme(option)}
                                    style={({ pressed }) => [
                                        styles.themeOption,
                                        {
                                            backgroundColor: inputBg,
                                            borderColor: isSelected
                                                ? "#5a835f"
                                                : borderColor,
                                        },
                                        isSelected && styles.themeOptionSelected,
                                        pressed && styles.pressed,
                                    ]}
                                >
                                    <MaterialIcons
                                        name={option.icon}
                                        size={22}
                                        color={
                                            isSelected
                                                ? "#5a835f"
                                                : secondaryColor
                                        }
                                    />
                                    <Text
                                        style={[
                                            styles.themeOptionLabel,
                                            {
                                                color: isSelected
                                                    ? textColor
                                                    : secondaryColor,
                                            },
                                        ]}
                                    >
                                        {option.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>

                {/* Botón de cerrar sesión al final */}
                {isAuthenticated && (
                    <Pressable
                        disabled={isLoggingOut}
                        onPress={handleLogoutPress}
                        accessibilityRole="button"
                        accessibilityLabel="Cerrar sesión"
                        style={({ pressed }) => [
                            styles.logoutButton,
                            {
                                backgroundColor: cardBg,
                                borderColor: isDark
                                    ? "rgba(239, 68, 68, 0.35)"
                                    : "rgba(220, 38, 38, 0.25)",
                            },
                            pressed && styles.pressed,
                            isLoggingOut && { opacity: 0.6 },
                        ]}
                    >
                        {isLoggingOut ? (
                            <ActivityIndicator size="small" color="#EF4444" />
                        ) : (
                            <MaterialCommunityIcons
                                name="logout"
                                size={20}
                                color="#EF4444"
                            />
                        )}
                        <Text style={styles.logoutButtonText}>
                            {isLoggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
                        </Text>
                    </Pressable>
                )}
            </ScrollView>
        </KeyboardAvoidingView>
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
        paddingHorizontal: Spacing.four,
        paddingBottom: Spacing.three,

        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    pressed: {
        opacity: 0.75,
        transform: [{ scale: 0.97 }],
    },
    scrollContent: {
        padding: Spacing.four,
        gap: 16,
    },
    sectionCard: {
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        padding: 16,
        gap: 14,
    },
    sectionTitle: {
        fontSize: 13,
        fontWeight: "600",
        textTransform: "uppercase",
        letterSpacing: 0.4,
    },
    stampSectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    stampPreviewBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 12,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
    },
    limitedTimeRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginTop: -4,
        paddingHorizontal: 2,
    },
    limitedTimeText: {
        fontSize: 12,
        fontWeight: "500",
    },
    stampPreviewMeta: {
        flex: 1,
        gap: 2,
    },
    stampPreviewCaption: {
        fontSize: 12,
        fontWeight: "500",
    },
    stampPreviewTitle: {
        fontSize: 16,
        fontWeight: "700",
    },
    stampPreviewHandle: {
        fontSize: 13,
        fontWeight: "600",
    },
    stampShapesGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 10,
    },
    stampShapeLabel: {
        fontSize: 13,
        fontWeight: "600",
    },
    avatarRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
    },
    avatarWrapper: {
        width: 84,
        height: 84,
        borderRadius: 42,
        borderWidth: 1,
        position: "relative",
    },
    avatarImage: {
        width: "100%",
        height: "100%",
        borderRadius: 42,
    },
    avatarPlaceholder: {
        width: "100%",
        height: "100%",
        borderRadius: 42,
        alignItems: "center",
        justifyContent: "center",
    },
    cameraBadge: {
        position: "absolute",
        right: 0,
        bottom: 0,
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: "#5a835f",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "#18181B",
    },
    avatarActions: {
        flex: 1,
        gap: 8,
    },
    secondaryActionButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        height: 42,
        paddingHorizontal: 14,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
    },
    secondaryActionText: {
        fontSize: 14,
        fontWeight: "600",
    },
    removePhotoButton: {
        alignSelf: "flex-start",
        paddingVertical: 4,
        paddingHorizontal: 4,
    },
    removePhotoText: {
        color: "#EF4444",
        fontSize: 13,
        fontWeight: "500",
    },
    input: {
        height: 48,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 14,
        fontSize: 16,
    },
    savePressable: {
        width: "100%",
    },
    saveButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        height: 46,
        borderRadius: 12,
    },
    saveButtonText: {
        color: "#FFFFFF",
        fontSize: 15,
        fontWeight: "600",
    },
    themeOptionsRow: {
        flexDirection: "row",
        gap: 10,
    },
    themeOption: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 14,
        borderRadius: 12,
        borderWidth: 1,
    },
    themeOptionSelected: {
        borderWidth: 2,
    },
    themeOptionLabel: {
        fontSize: 13,
        fontWeight: "600",
    },
    logoutButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        height: 48,
        borderRadius: 14,
        borderWidth: 1,
        marginTop: 4,
    },
    logoutButtonText: {
        color: "#EF4444",
        fontSize: 15,
        fontWeight: "700",
    },
    nativeGlassButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
    },
    stampShapeCard: {
        width: "48.2%",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 10,
        paddingHorizontal: 8,
        borderRadius: 12,
        borderWidth: 1,
        position: "relative",
    },
    seasonalClockBadge: {
        position: "absolute",
        top: 6,
        right: 6,
        zIndex: 2,
    },
});