import React, { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { BibStampSvg, STAMP_SHAPES, type StampShapeId } from "@/components/stamp-svg";

type BibStampPreviewSectionProps = {
    username: string;
    selectedShape: StampShapeId;
    onSelectShape: (shape: StampShapeId) => Promise<void> | void;
    cardBg: string;
    borderColor: string;
    textColor: string;
    secondaryTextColor: string;
    accentColor?: string;
};

export function BibStampPreviewSection({
    username,
    selectedShape,
    onSelectShape,
    cardBg,
    borderColor,
    textColor,
    secondaryTextColor,
    accentColor = "#5a835f",
}: BibStampPreviewSectionProps) {
    const [savingShape, setSavingShape] = useState<StampShapeId | null>(null);

    const handlePressShape = async (shape: StampShapeId) => {
        if (savingShape !== null) return;
        setSavingShape(shape);
        try {
            await onSelectShape(shape);
        } finally {
            setSavingShape(null);
        }
    };

    return (
        <View
            style={[
                styles.container,
                { backgroundColor: cardBg, borderColor },
            ]}
        >
            <View style={styles.headerRow}>
                <View style={styles.headerTextGroup}>
                    <Text style={[styles.sectionTitle, { color: textColor }]}>
                        Tu sello Bib
                    </Text>
                    <Text style={[styles.sectionSubtitle, { color: secondaryTextColor }]}>
                        Elige la silueta con la que estamparás las sesiones de tus amigos.
                    </Text>
                </View>
                {savingShape !== null && (
                    <ActivityIndicator size="small" color={accentColor} />
                )}
            </View>

            {/* Previsualización principal del sello activo */}
            <View style={[styles.previewBox, { borderColor }]}>
                <BibStampSvg
                    username={username}
                    shape={selectedShape}
                    size={112}
                    accentColor={accentColor}
                />
                <View style={styles.previewMeta}>
                    <Text style={[styles.previewLabel, { color: secondaryTextColor }]}>
                        Silueta activa
                    </Text>
                    <Text style={[styles.previewShapeName, { color: textColor }]}>
                        {STAMP_SHAPES.find((s) => s.id === selectedShape)?.label ?? "Clásico"}
                    </Text>
                    <Text
                        numberOfLines={1}
                        style={[styles.previewHandle, { color: accentColor }]}
                    >
                        {username.trim()
                            ? username.trim().startsWith("@")
                                ? username.trim()
                                : `@${username.trim()}`
                            : "@usuario"}
                    </Text>
                </View>
            </View>

            {/* Selector de siluetas */}
            <View style={styles.shapesGrid}>
                {STAMP_SHAPES.map((item) => {
                    const isSelected = item.id === selectedShape;
                    const isBusy = savingShape === item.id;

                    return (
                        <Pressable
                            key={item.id}
                            onPress={() => handlePressShape(item.id)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: isSelected }}
                            accessibilityLabel={`Seleccionar silueta ${item.label}`}
                            style={({ pressed }) => [
                                styles.shapeOption,
                                {
                                    borderColor: isSelected ? accentColor : borderColor,
                                    backgroundColor: isSelected ? `${accentColor}14` : "transparent",
                                },
                                pressed && styles.shapeOptionPressed,
                            ]}
                        >
                            <BibStampSvg
                                username={username}
                                shape={item.id}
                                size={66}
                                accentColor={accentColor}
                            />
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.shapeLabel,
                                    {
                                        color: isSelected ? accentColor : textColor,
                                        fontWeight: isSelected ? "700" : "500",
                                    },
                                ]}
                            >
                                {isBusy ? "Guardando…" : item.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        padding: 14,
        gap: 14,
    },
    headerRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: 8,
    },
    headerTextGroup: {
        flex: 1,
        gap: 2,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: "700",
    },
    sectionSubtitle: {
        fontSize: 13,
        lineHeight: 18,
    },
    previewBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
        padding: 12,
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
    },
    previewMeta: {
        flex: 1,
        gap: 3,
    },
    previewLabel: {
        fontSize: 12,
        fontWeight: "500",
    },
    previewShapeName: {
        fontSize: 17,
        fontWeight: "700",
    },
    previewHandle: {
        fontSize: 14,
        fontWeight: "600",
    },
    shapesGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        gap: 10,
    },
    shapeOption: {
        width: "48%",
        borderRadius: 12,
        borderWidth: 1.5,
        paddingVertical: 10,
        paddingHorizontal: 8,
        alignItems: "center",
        gap: 6,
    },
    shapeOptionPressed: {
        opacity: 0.8,
        transform: [{ scale: 0.98 }],
    },
    shapeLabel: {
        fontSize: 13,
        textAlign: "center",
    },
});