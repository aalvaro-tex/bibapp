import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, useColorScheme } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const PATH_B_1 = `M 164 626
  C 210 606, 268 548, 308 486
  C 344 430, 368 358, 360 324
  C 352 290, 314 316, 294 374
  C 262 468, 232 586, 250 648
  C 266 702, 326 696, 372 642
  C 410 598, 424 532, 394 504
  C 368 480, 328 504, 330 544
  C 332 586, 386 600, 444 570`;

const PATH_I = `M 444 570
  C 488 548, 520 518, 540 492
  C 514 550, 496 620, 514 662
  C 532 702, 594 690, 646 630`;

const PATH_B_2 = `M 646 630
  C 694 574, 742 468, 762 396
  C 778 338, 764 300, 738 308
  C 706 318, 670 398, 650 478
  C 626 574, 622 652, 656 678
  C 694 708, 760 678, 796 614
  C 824 564, 816 508, 782 496
  C 750 484, 718 514, 728 552
  C 738 590, 800 598, 864 552`;

const LEN_B1 = 1400;
const LEN_I = 700;
const LEN_B2 = 1500;

type AnimatedBibSplashProps = {
    onFinish: () => void;
};

export function AnimatedBibSplash({ onFinish }: AnimatedBibSplashProps) {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === "dark";

    const bgColor = isDark ? "#09090b" : "#5a835f";
    const strokeColor = "#FFFFFF";

    const b1Offset = useRef(new Animated.Value(LEN_B1)).current;
    const iOffset = useRef(new Animated.Value(LEN_I)).current;
    const b2Offset = useRef(new Animated.Value(LEN_B2)).current;

    const dotScale = useRef(new Animated.Value(0)).current;
    const dotOpacity = useRef(new Animated.Value(0)).current;
    const containerOpacity = useRef(new Animated.Value(1)).current;
    const finishedRef = useRef(false);

    const completeOnce = () => {
        if (finishedRef.current) return;
        finishedRef.current = true;
        onFinish();
    };

    useEffect(() => {
        const fallbackTimer = setTimeout(completeOnce, 3500);

        const anim = Animated.sequence([
            Animated.timing(b1Offset, {
                toValue: 0,
                duration: 450,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: false,
            }),
            Animated.timing(iOffset, {
                toValue: 0,
                duration: 320,
                easing: Easing.inOut(Easing.cubic),
                useNativeDriver: false,
            }),
            Animated.parallel([
                Animated.spring(dotScale, {
                    toValue: 1,
                    friction: 5,
                    tension: 220,
                    useNativeDriver: true,
                }),
                Animated.timing(dotOpacity, {
                    toValue: 1,
                    duration: 140,
                    useNativeDriver: true,
                }),
            ]),
            Animated.timing(b2Offset, {
                toValue: 0,
                duration: 500,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: false,
            }),
            Animated.delay(250),
            Animated.timing(containerOpacity, {
                toValue: 0,
                duration: 320,
                useNativeDriver: true,
            }),
        ]);

        anim.start(({ finished }) => {
            clearTimeout(fallbackTimer);
            if (finished) completeOnce();
        });

        return () => {
            clearTimeout(fallbackTimer);
            anim.stop();
        };
    }, [b1Offset, iOffset, b2Offset, dotScale, dotOpacity, containerOpacity]);

    return (
        <Animated.View
            pointerEvents="none"
            style={[
                StyleSheet.absoluteFill,
                styles.container,
                { backgroundColor: bgColor, opacity: containerOpacity },
            ]}
        >
            <Svg width={220} height={130} viewBox="164 290 700 415" fill="none">
                <AnimatedPath
                    d={PATH_B_1}
                    stroke={strokeColor}
                    strokeWidth={50}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={LEN_B1}
                    strokeDashoffset={b1Offset}
                />
                <AnimatedPath
                    d={PATH_I}
                    stroke={strokeColor}
                    strokeWidth={50}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={LEN_I}
                    strokeDashoffset={iOffset}
                />
                <AnimatedPath
                    d={PATH_B_2}
                    stroke={strokeColor}
                    strokeWidth={50}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={LEN_B2}
                    strokeDashoffset={b2Offset}
                />
                <AnimatedCircle
                    cx="556"
                    cy="412"
                    r="24"
                    fill={strokeColor}
                    opacity={dotOpacity}
                    origin="556, 412"
                    scale={dotScale}
                />
            </Svg>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: "center",
        justifyContent: "center",
        zIndex: 999,
    },
});