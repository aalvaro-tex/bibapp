import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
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
import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { signInStudent } from "@/lib/social";
import { useUserSettings } from "@/context/user-settings-context";
import { GlassView } from "expo-glass-effect";

export default function LoginStudentScreen() {
    const colorScheme = useColorScheme();
    const insets = useSafeAreaInsets();
    const { refreshProfileId, updateUsername } = useUserSettings();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const isDark = colorScheme === "dark";
    const bgColor = isDark ? "#09090B" : "#FFFFFF";
    const inputBg = isDark ? "#18181B" : "#F4F4F5";
    const borderColor = isDark ? "#27272A" : "#E4E4E7";
    const textColor = isDark ? "#FFFFFF" : "#000000";
    const secondaryColor = isDark ? "#A1A1AA" : "#71717A";

    const handleLogin = async () => {
        if (submitting) return;
        setSubmitting(true);

        try {
            const profile = await signInStudent(email, password);
            const resolvedId = await refreshProfileId();
            if (profile.username) {
                await updateUsername(profile.username);
            }

            // Aquí puedes disparar la sincronización de sesiones locales pendientes
            // usando `resolvedId ?? Number(profile.id)` si aplica.
            void resolvedId;

            router.replace("/(tabs)");
        } catch (err: unknown) {
            const message =
                err instanceof Error
                    ? err.message
                    : "Correo o contraseña incorrectos.";
            Alert.alert("Error al iniciar sesión", message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: bgColor }]}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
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
                    <ThemedText type="title"
                        style={
                            [
                                { marginLeft: Spacing.two }
                            ]
                        }>Iniciar sesión</ThemedText>
                </View>


                <Text style={[styles.subtitle, { color: secondaryColor }]}>
                    Accede con tu cuenta de estudiante para sincronizar tus sesiones y
                    seguir a tus compañeros.
                </Text>

                <View style={styles.form}>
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
                            placeholder="Tu contraseña"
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
                        onPress={handleLogin}
                        style={({ pressed }) => [
                            styles.submitButton,
                            pressed && { opacity: 0.8 },
                            submitting && { opacity: 0.6 },
                        ]}
                    >
                        {submitting ? (
                            <ActivityIndicator color="#FFFFFF" />
                        ) : (
                            <Text style={styles.submitButtonText}>Entrar</Text>
                        )}
                    </Pressable>

                    <Pressable
                        onPress={() => router.push("/register")}
                        style={styles.registerLink}
                    >
                        <Text style={[styles.registerLinkText, { color: secondaryColor }]}>
                            ¿No tienes cuenta?{" "}
                            <Text style={{ color: "#5a835f", fontWeight: "700" }}>
                                Crear cuenta de estudiante
                            </Text>
                        </Text>
                    </Pressable>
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
        alignItems: "flex-start",
        flexDirection: "row"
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
    registerLink: {
        alignItems: "center",
        paddingVertical: 8,
    },
    registerLinkText: {
        fontSize: 14,
    },
    nativeGlassButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
    },
});