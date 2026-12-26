import { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, useColorScheme, View } from "react-native";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { MaterialIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Spacing } from "@/constants/theme";

type GlassToastProps = {
    visible: boolean;
    message: string;
    onHide?: () => void;
    duration?: number;
};

export function GlassToast({
    visible,
    message,
    onHide,
    duration = 2200,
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
                    duration: 200,
                    useNativeDriver: true,
                }),
                Animated.timing(translateY, {
                    toValue: -16,
                    duration: 200,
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
                styles.wrapper,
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
                        styles.toast,
                        !supportsLiquidGlass &&
                        (isDark ? styles.toastFallbackDark : styles.toastFallbackLight),
                    ]}
                >
                    <View style={styles.iconBadge}>
                        <MaterialIcons name="check" size={16} color="#FFFFFF" />
                    </View>
                    <Text
                        numberOfLines={2}
                        style={[
                            styles.message,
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

const styles = StyleSheet.create({
    wrapper: {
        position: "absolute",
        left: Spacing.four,
        right: Spacing.four,
        alignItems: "center",
        zIndex: 100,
    },
    toast: {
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
    iconBadge: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "#22C55E",
        alignItems: "center",
        justifyContent: "center",
    },
    message: {
        fontSize: 14,
        fontWeight: "600",
        flexShrink: 1,
    },
});