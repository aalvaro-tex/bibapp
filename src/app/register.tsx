import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    useColorScheme,
    View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { registerStudent } from "@/lib/social";
import { useUserSettings } from "@/context/user-settings-context";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";

type GlassToastProps = {
    visible: boolean;
    message: string;
    onHide?: () => void;
    duration?: number;
};

function GlassToast({
    visible,
    message,
    onHide,
    duration = 2000,
}: GlassToastProps) {
    const colorScheme = useColorScheme();
    const insets = useSafeAreaInsets();
    const opacity = useRef(new Animated.Value(0)).current;
    const translateY = useRef(new Animated.Value(-16)).current;

    const isDark = colorScheme === "dark";
    const supportsLiquidGlass = isLiquidGlassAvailable();

    useEffect(() => {
        if (!visible) return;

        Animated.parallel([
            Animated.timing(opacity, {
                toValue: 1,
                duration: 220,
                useNativeDriver: true,
            }),
            Animated.spring(translateY, {
                toValue: 0,
                tension: 120,
                friction: 14,
                useNativeDriver: true,
            }),
        ]).start();

        const hideTimer = setTimeout(() => {
            Animated.parallel([
                Animated.timing(opacity, {
                    toValue: 0,
                    duration: 180,
                    useNativeDriver: true,
                }),
                Animated.timing(translateY, {
                    toValue: -16,
                    duration: 180,
                    useNativeDriver: true,
                }),
            ]).start(({ finished }) => {
                if (finished) {
                    onHide?.();
                }
            });
        }, duration);

        return () => clearTimeout(hideTimer);
    }, [visible, duration, onHide, opacity, translateY]);

    if (!visible) return null;

    return (
        <View
            pointerEvents="none"
            style={[
                styles.toastWrapper,
                { top: insets.top + Spacing.two },
            ]}
        >
            <Animated.View
                style={{
                    opacity,
                    transform: [{ translateY }],
                }}
            >
                <GlassView
                    glassEffectStyle="regular"
                    isInteractive
                    style={[
                        styles.toastCard,
                        !supportsLiquidGlass &&
                        (isDark
                            ? styles.toastFallbackDark
                            : styles.toastFallbackLight),
                    ]}
                >
                    <View style={styles.toastIconBadge}>
                        <MaterialIcons name="check" size={16} color="#FFFFFF" />
                    </View>
                    <Text
                        numberOfLines={2}
                        style={[
                            styles.toastMessage,
                            { color: isDark ? "#FFFFFF" : "#000000" },
                        ]}
                    >
                        {message}
                    </Text>
                </GlassView>
            </Animated.View>
        </View>
    );
}

export default function RegisterStudentScreen() {
    const colorScheme = useColorScheme();
    const insets = useSafeAreaInsets();
    const { username: savedUsername, isLoaded, updateUsername } = useUserSettings();

    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const hasPrefilledUsername = useRef(false);
    const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (!isLoaded || hasPrefilledUsername.current) return;

        const trimmed = savedUsername?.trim() ?? "";
        // Carga el nombre guardado en ajustes si existe y no es el placeholder genérico
        if (trimmed && trimmed.toLowerCase() !== "estudiante") {
            setUsername(trimmed);
        }
        hasPrefilledUsername.current = true;
    }, [isLoaded, savedUsername]);

    useEffect(() => {
        return () => {
            if (redirectTimerRef.current) {
                clearTimeout(redirectTimerRef.current);
            }
        };
    }, []);

    const isDark = colorScheme === "dark";
    const bgColor = isDark ? "#09090B" : "#FFFFFF";
    const inputBg = isDark ? "#18181B" : "#F4F4F5";
    const borderColor = isDark ? "#27272A" : "#E4E4E7";
    const textColor = isDark ? "#FFFFFF" : "#000000";
    const secondaryColor = isDark ? "#A1A1AA" : "#71717A";

    const handleRegister = async () => {
        if (submitting) return;
        setSubmitting(true);

        try {
            const trimmedUsername = username.trim();
            const result = await registerStudent({
                username,
                email,
                password,
            });

            await updateUsername(trimmedUsername);

            if (result.requiresEmailConfirmation) {
                setToastMessage(
                    "Registro correcto. Revisa tu correo para confirmar la cuenta."
                );
                redirectTimerRef.current = setTimeout(() => {
                    router.back();
                }, 1400);
            } else {
                const welcomeName = result.profile?.username ?? trimmedUsername;
                setToastMessage(
                    welcomeName
                        ? `Registro correcto. ¡Bienvenido/a, ${welcomeName}!`
                        : "Registro completado con éxito."
                );
                redirectTimerRef.current = setTimeout(() => {
                    router.replace("/(tabs)");
                }, 1100);
            }
        } catch (err: unknown) {
            const message =
                err instanceof Error
                    ? err.message
                    : "No se pudo completar el registro.";
            Alert.alert("Error en el registro", message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: bgColor }]}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <GlassToast
                visible={toastMessage !== null}
                message={toastMessage ?? ""}
                onHide={() => setToastMessage(null)}
            />

            <ScrollView
                contentContainerStyle={[
                    styles.content,
                    {
                        paddingTop: insets.top + Spacing.three,
                        paddingBottom: Math.max(insets.bottom, 24) + Spacing.four,
                    },
                ]}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.topRow}>
                    <Pressable
                        onPress={() => router.back()}
                        hitSlop={8}
                        accessibilityLabel="Volver"
                    >
                        <GlassView
                            style={styles.nativeGlassButton}
                            glassEffectStyle="regular"
                            isInteractive
                        >
                            <MaterialIcons
                                name="keyboard-arrow-left"
                                size={24}
                                color={isDark ? "#FFFFFF" : "#000000"}
                            />
                        </GlassView>
                    </Pressable>
                    <ThemedText type="title" style={[{ marginLeft: Spacing.two }]}>
                        Registrarse
                    </ThemedText>
                </View>

                <Text style={[styles.subtitle, { color: secondaryColor }]}>
                    Regístrate para guardar tus sesiones, seguir a compañeros y ver su
                    actividad en el inicio.
                </Text>

                <View style={styles.form}>
                    <View style={styles.field}>
                        <Text style={[styles.label, { color: secondaryColor }]}>
                            Nombre de usuario
                        </Text>
                        <TextInput
                            value={username}
                            onChangeText={setUsername}
                            placeholder="Ej. ana_estudio"
                            placeholderTextColor={secondaryColor}
                            autoCapitalize="none"
                            autoCorrect={false}
                            maxLength={11}
                            style={[
                                styles.input,
                                { backgroundColor: inputBg, borderColor, color: textColor },
                            ]}
                        />
                    </View>

                    <View style={styles.field}>
                        <Text style={[styles.label, { color: secondaryColor }]}>
                            Correo electrónico
                        </Text>
                        <TextInput
                            value={email}
                            onChangeText={setEmail}
                            placeholder="tu@correo.com"
                            placeholderTextColor={secondaryColor}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoCorrect={false}
                            style={[
                                styles.input,
                                { backgroundColor: inputBg, borderColor, color: textColor },
                            ]}
                        />
                    </View>

                    <View style={styles.field}>
                        <Text style={[styles.label, { color: secondaryColor }]}>
                            Contraseña
                        </Text>
                        <TextInput
                            value={password}
                            onChangeText={setPassword}
                            placeholder="Mínimo 6 caracteres"
                            placeholderTextColor={secondaryColor}
                            secureTextEntry
                            style={[
                                styles.input,
                                { backgroundColor: inputBg, borderColor, color: textColor },
                            ]}
                        />
                    </View>

                    <Pressable
                        disabled={submitting}
                        onPress={handleRegister}
                        style={({ pressed }) => [
                            styles.submitButton,
                            pressed && { opacity: 0.8 },
                            submitting && { opacity: 0.6 },
                        ]}
                    >
                        {submitting ? (
                            <ActivityIndicator color="#FFFFFF" />
                        ) : (
                            <Text style={styles.submitButtonText}>Registrarme</Text>
                        )}
                    </Pressable>

                    <Text style={[styles.subtitle, { color: secondaryColor }]}>
                        Si ya tenías sesiones guardadas, se sincronizarán automáticamente con el servidor
                    </Text>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: {
        paddingHorizontal: Spacing.four,
        gap: 12,
    },
    topRow: {
        marginBottom: 4,
        alignItems: "center",
        flexDirection: "row",
    },
    subtitle: {
        fontSize: 14,
        lineHeight: 20,
    },
    form: {
        marginTop: 8,
        gap: 16,
    },
    field: {
        gap: 6,
    },
    label: {
        fontSize: 13,
        fontWeight: "600",
    },
    input: {
        height: 48,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 14,
        fontSize: 15,
    },
    submitButton: {
        marginTop: 8,
        height: 50,
        borderRadius: 12,
        backgroundColor: "#5a835f",
        alignItems: "center",
        justifyContent: "center",
    },
    submitButtonText: {
        color: "#FFFFFF",
        fontSize: 16,
        fontWeight: "700",
    },
    nativeGlassButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
    },
    toastWrapper: {
        position: "absolute",
        left: Spacing.four,
        right: Spacing.four,
        alignItems: "center",
        zIndex: 100,
    },
    toastCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 24,
        maxWidth: "100%",
    },
    toastFallbackDark: {
        backgroundColor: "rgba(29, 29, 35, 0.92)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.20)",
    },
    toastFallbackLight: {
        backgroundColor: "rgba(255, 255, 255, 0.94)",
        borderWidth: 1,
        borderColor: "rgba(0, 0, 0, 0.10)",
    },
    toastIconBadge: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "#22C55E",
        alignItems: "center",
        justifyContent: "center",
    },
    toastMessage: {
        fontSize: 14,
        fontWeight: "600",
        flexShrink: 1,
    },
});