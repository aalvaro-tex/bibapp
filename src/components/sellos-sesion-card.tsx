import React, { useEffect, useRef, useState } from "react";
import { Animated, LayoutChangeEvent, StyleSheet, View } from "react-native";
import { BibStampSvg, type StampShapeId } from "@/components/stamp-svg";

export type CardStampData = {
    id: string | number;
    stamperId: number;
    username: string;
    shape: StampShapeId;
    xRatio?: number;
    yRatio?: number;
};

type ScatteredSessionStampsProps = {
    stamps: CardStampData[];
    /** ID del sello recién estampado para animarlo */
    lastStampedKey?: string | number | null;
    stampSize?: number;
};

// Ratio dentro de la mitad derecha (0 = borde izquierdo de la mitad derecha, 1 = borde derecho)
const RIGHT_HALF_SPOTS = [
    { xRatio: 0.72, yOffset: 56, rotate: "-10deg" },
    { xRatio: 0.22, yOffset: 74, rotate: "8deg" },
    { xRatio: 0.52, yOffset: 94, rotate: "-6deg" },
    { xRatio: 0.08, yOffset: 60, rotate: "12deg" },
    { xRatio: 0.36, yOffset: 88, rotate: "-13deg" },
    { xRatio: 0.82, yOffset: 82, rotate: "6deg" },
];

function getSpotForStamp(stamp: CardStampData, index: number) {
    const seed = Math.abs(Number(stamp.stamperId) || index + 1) + index * 3;
    return RIGHT_HALF_SPOTS[seed % RIGHT_HALF_SPOTS.length];
}

function AnimatedStampItem({
    stamp,
    index,
    size,
    containerWidth,
    containerHeight,
    isNewlyStamped,
}: {
    stamp: CardStampData;
    index: number;
    size: number;
    containerWidth: number;
    containerHeight: number;
    isNewlyStamped: boolean;
}) {
    const spot = getSpotForStamp(stamp, index);

    const scale = useRef(new Animated.Value(isNewlyStamped ? 0.35 : 1)).current;
    const opacity = useRef(
        new Animated.Value(isNewlyStamped ? 0 : 0.95)
    ).current;
    const entryRotate = useRef(
        new Animated.Value(isNewlyStamped ? -18 : 0)
    ).current;

    const lockedCoordsRef = useRef<{ left: number; top: number } | null>(null);

    useEffect(() => {
        if (!isNewlyStamped) return;

        scale.setValue(0.35);
        opacity.setValue(0);
        entryRotate.setValue(-18);

        Animated.parallel([
            Animated.spring(scale, {
                toValue: 1,
                friction: 5,
                tension: 190,
                useNativeDriver: true,
            }),
            Animated.timing(opacity, {
                toValue: 0.96,
                duration: 160,
                useNativeDriver: true,
            }),
            Animated.spring(entryRotate, {
                toValue: 0,
                friction: 6,
                tension: 150,
                useNativeDriver: true,
            }),
        ]).start();
    }, [isNewlyStamped, scale, opacity, entryRotate]);

    const animatedSpin = entryRotate.interpolate({
        inputRange: [-18, 0],
        outputRange: ["-18deg", "0deg"],
    });

    const hasCustomCoords =
        typeof stamp.xRatio === "number" && typeof stamp.yRatio === "number";

    if (
        hasCustomCoords &&
        containerWidth > 0 &&
        containerHeight > 0 &&
        lockedCoordsRef.current === null
    ) {
        lockedCoordsRef.current = {
            left: stamp.xRatio! * Math.max(0, containerWidth - size),
            top: stamp.yRatio! * Math.max(0, containerHeight - size),
        };
    }

    const halfCardStart = containerWidth * 0.5;
    const rightHalfWidth = Math.max(size, containerWidth * 0.5 - 12);
    const maxStampLeft = Math.max(halfCardStart, containerWidth - size - 8);
    const rawRightLeft =
        halfCardStart + spot.xRatio * Math.max(0, rightHalfWidth - size);
    const clampedRightLeft = Math.min(
        maxStampLeft,
        Math.max(halfCardStart, rawRightLeft)
    );

    const positionStyle = hasCustomCoords
        ? (lockedCoordsRef.current ?? {
            left: stamp.xRatio! * Math.max(0, containerWidth - size),
            top: stamp.yRatio! * Math.max(0, containerHeight - size),
        })
        : {
            left: clampedRightLeft,
            bottom: spot.yOffset,
        };

    return (
        <Animated.View
            style={[
                styles.stampWrapper,
                positionStyle,
                {
                    zIndex: index + 1,
                    opacity,
                    transform: [
                        { scale },
                        { rotate: spot.rotate },
                        { rotate: animatedSpin },
                    ],
                },
            ]}
        >
            <BibStampSvg
                username={stamp.username}
                shape={stamp.shape}
                size={size}
                accentColor="#5a835f"
                showSeasonalBadge={false}
            />
        </Animated.View>
    );
}

export function ScatteredSessionStamps({
    stamps,
    lastStampedKey = null,
    stampSize = 66,
}: ScatteredSessionStampsProps) {
    const [cardSize, setCardSize] = useState({ width: 0, height: 0 });

    if (!stamps || stamps.length === 0) {
        return null;
    }

    const handleLayout = (e: LayoutChangeEvent) => {
        const { width, height } = e.nativeEvent.layout;
        if (
            width > 0 &&
            height > 0 &&
            (Math.abs(width - cardSize.width) > 1 ||
                Math.abs(height - cardSize.height) > 1)
        ) {
            setCardSize({ width, height });
        }
    };

    return (
        <View
            pointerEvents="none"
            onLayout={handleLayout}
            style={styles.overlayContainer}
        >
            {cardSize.width > 0 &&
                cardSize.height > 0 &&
                stamps.map((stamp, index) => {
                    const key = stamp.id ?? `${stamp.stamperId}-${index}`;
                    const isNewlyStamped =
                        lastStampedKey !== null &&
                        (stamp.id === lastStampedKey ||
                            stamp.stamperId === lastStampedKey ||
                            key === lastStampedKey);

                    return (
                        <AnimatedStampItem
                            key={String(key)}
                            stamp={stamp}
                            index={index}
                            size={stampSize}
                            containerWidth={cardSize.width}
                            containerHeight={cardSize.height}
                            isNewlyStamped={isNewlyStamped}
                        />
                    );
                })}
        </View>
    );
}

const styles = StyleSheet.create({
    overlayContainer: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
    },
    stampWrapper: {
        position: "absolute",
    },
});