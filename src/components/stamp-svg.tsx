import React from "react";
import { StyleProp, View, ViewStyle } from "react-native";
import Svg, {
    Circle,
    Defs,
    G,
    LinearGradient,
    Path,
    Polygon,
    Rect,
    Stop,
    Text as SvgText,
} from "react-native-svg";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
    isSeasonalStampShape,
    SEASONAL_STAMP_SHAPES,
    STAMP_SHAPES,
    type StampShapeId,
    type StampShapeOption,
} from "@/lib/stamps";

export {
    SEASONAL_STAMP_SHAPES,
    STAMP_SHAPES,
    type StampShapeId,
    type StampShapeOption,
};

export type BibStampSvgProps = {
    username: string;
    shape?: StampShapeId;
    size?: number;
    accentColor?: string;
    showSeasonalBadge?: boolean;
    style?: StyleProp<ViewStyle>;
};

function formatStampLabel(raw: string): string {
    const cleaned = raw.trim() || "bib";
    const withAt = cleaned.startsWith("@") ? cleaned : `@${cleaned}`;
    return withAt.length > 14 ? `${withAt.slice(0, 13)}…` : withAt;
}

export function BibStampSvg({
    username,
    shape = "classic",
    size = 88,
    accentColor = "#5a835f",
    showSeasonalBadge = true,
    style,
}: BibStampSvgProps) {
    const label = formatStampLabel(username);
    const fontSize = label.length > 10 ? 14 : label.length > 7 ? 16 : 17;
    const isSeasonal = showSeasonalBadge && isSeasonalStampShape(shape);

    return (
        <View style={[{ width: size, height: size, position: "relative" }, style]}>
            {isSeasonal && (
                <View
                    pointerEvents="none"
                    style={{
                        position: "absolute",
                        top: -4,
                        right: -4,
                        zIndex: 3,
                    }}
                >
                    <MaterialCommunityIcons
                        name="clock-time-eight-outline"
                        size={24}
                        color="#5a835f"
                    />
                </View>
            )}

            <Svg width={size} height={size} viewBox="0 0 160 160" fill="none">
                <Defs>
                    <LinearGradient id="bibStampFill" x1="0%" y1="0%" x2="100%" y2="100%">
                        <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
                        <Stop offset="100%" stopColor="#DCFCE7" stopOpacity="0.92" />
                    </LinearGradient>
                    <LinearGradient id="xmasTreeGrad" x1="50%" y1="0%" x2="50%" y2="100%">
                        <Stop offset="0%" stopColor="#22C55E" stopOpacity="0.96" />
                        <Stop offset="55%" stopColor="#15803D" stopOpacity="0.96" />
                        <Stop offset="100%" stopColor="#14532D" stopOpacity="0.98" />
                    </LinearGradient>
                </Defs>

                {shape === "classic" && (
                    <G>
                        <Rect
                            x="12"
                            y="34"
                            width="136"
                            height="92"
                            rx="18"
                            fill="url(#bibStampFill)"
                            stroke={accentColor}
                            strokeWidth="4.5"
                        />
                        <Rect
                            x="20"
                            y="42"
                            width="120"
                            height="76"
                            rx="13"
                            fill="none"
                            stroke={accentColor}
                            strokeWidth="2"
                            strokeDasharray="6 5"
                        />
                        <SvgText
                            x="80"
                            y="66"
                            textAnchor="middle"
                            fill={accentColor}
                            fontSize="11"
                            fontWeight="800"
                            letterSpacing="2"
                        >
                            BIB
                        </SvgText>
                    </G>
                )}

                {shape === "badge" && (
                    <G>
                        <Path
                            d="M 80 16
                 L 136 36
                 V 82
                 C 136 116, 112 138, 80 148
                 C 48 138, 24 116, 24 82
                 V 36 Z"
                            fill="url(#bibStampFill)"
                            stroke={accentColor}
                            strokeWidth="4.5"
                            strokeLinejoin="round"
                        />
                        <Path
                            d="M 80 25
                 L 127 42
                 V 81
                 C 127 109, 107 128, 80 137
                 C 53 128, 33 109, 33 81
                 V 42 Z"
                            fill="none"
                            stroke={accentColor}
                            strokeWidth="1.8"
                            strokeOpacity="0.55"
                            strokeLinejoin="round"
                        />
                        <SvgText
                            x="80"
                            y="58"
                            textAnchor="middle"
                            fill={accentColor}
                            fontSize="10.5"
                            fontWeight="800"
                            letterSpacing="2"
                        >
                            BIB
                        </SvgText>
                    </G>
                )}

                {shape === "bookmark" && (
                    <G>
                        <Path
                            d="M 32 18
                 H 128
                 V 142
                 L 80 116
                 L 32 142 Z"
                            fill="url(#bibStampFill)"
                            stroke={accentColor}
                            strokeWidth="4.5"
                            strokeLinejoin="round"
                        />
                        <Path
                            d="M 41 27
                 H 119
                 V 127
                 L 80 106
                 L 41 127 Z"
                            fill="none"
                            stroke={accentColor}
                            strokeWidth="1.8"
                            strokeDasharray="5 4"
                            strokeLinejoin="round"
                        />
                        <SvgText
                            x="80"
                            y="50"
                            textAnchor="middle"
                            fill={accentColor}
                            fontSize="10.5"
                            fontWeight="800"
                            letterSpacing="2"
                        >
                            BIB
                        </SvgText>
                    </G>
                )}

                {shape === "seal" && (
                    <G>
                        <Circle
                            cx="80"
                            cy="80"
                            r="62"
                            fill="url(#bibStampFill)"
                            stroke={accentColor}
                            strokeWidth="4.5"
                        />
                        <Circle
                            cx="80"
                            cy="80"
                            r="53"
                            fill="none"
                            stroke={accentColor}
                            strokeWidth="2"
                            strokeDasharray="5 5"
                        />
                        <SvgText
                            x="80"
                            y="56"
                            textAnchor="middle"
                            fill={accentColor}
                            fontSize="10.5"
                            fontWeight="800"
                            letterSpacing="2.2"
                        >
                            BIB
                        </SvgText>
                    </G>
                )}

                {shape === "christmas" && (
                    <G>
                        {/* Tronco del árbol */}
                        <Rect
                            x="71"
                            y="128"
                            width="18"
                            height="18"
                            rx="3"
                            fill="#78350F"
                            stroke="#451A03"
                            strokeWidth="2.5"
                        />

                        {/* Copas escalonadas del árbol de Navidad */}
                        <Path
                            d="M 80 28
                               L 44 68
                               H 58
                               L 30 98
                               H 46
                               L 18 130
                               H 142
                               L 114 98
                               H 130
                               L 102 68
                               H 116 Z"
                            fill="url(#xmasTreeGrad)"
                            stroke="#FFFFFF"
                            strokeWidth="3.5"
                            strokeLinejoin="round"
                        />

                        {/* Borde interior punteado sutil */}
                        <Path
                            d="M 80 39
                               L 56 67
                               H 67
                               L 44 92
                               H 57
                               L 35 121
                               H 125
                               L 103 92
                               H 116
                               L 93 67
                               H 104 Z"
                            fill="none"
                            stroke="#DCFCE7"
                            strokeWidth="1.5"
                            strokeDasharray="4 4"
                            strokeOpacity="0.65"
                            strokeLinejoin="round"
                        />

                        {/* Estrella en la cima */}
                        <Polygon
                            points="80,10 83.8,17.8 92.4,19 86.2,25 87.6,33.6 80,29.6 72.4,33.6 73.8,25 67.6,19 76.2,17.8"
                            fill="#FBBF24"
                            stroke="#B45309"
                            strokeWidth="1.8"
                            strokeLinejoin="round"
                        />

                        {/* Bolitas navideñas de colores */}
                        <Circle cx="64" cy="78" r="4.2" fill="#EF4444" />
                        <Circle cx="96" cy="82" r="4.2" fill="#FBBF24" />
                        <Circle cx="52" cy="108" r="4.5" fill="#38BDF8" />
                        <Circle cx="108" cy="106" r="4.5" fill="#F43F5E" />

                        {/* Franja clara en el centro para que el @usuario se lea bien */}
                        <Rect
                            x="24"
                            y="83"
                            width="112"
                            height="24"
                            rx="8"
                            fill="#FFFFFF"
                            fillOpacity="0.92"
                        />
                    </G>
                )}

                {shape === "bib" && (
                    <G>
                        <G
                            transform="translate(18, 16) scale(0.121)"
                            fill="none"
                            stroke={accentColor}
                            strokeWidth="50"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <Path
                                d="M 164 626
                                   C 210 606, 268 548, 308 486
                                   C 344 430, 368 358, 360 324
                                   C 352 290, 314 316, 294 374
                                   C 262 468, 232 586, 250 648
                                   C 266 702, 326 696, 372 642
                                   C 410 598, 424 532, 394 504
                                   C 368 480, 328 504, 330 544
                                   C 332 586, 386 600, 444 570
                                   C 488 548, 520 518, 540 492
                                   C 514 550, 496 620, 514 662
                                   C 532 702, 594 690, 646 630
                                   C 694 574, 742 468, 762 396
                                   C 778 338, 764 300, 738 308
                                   C 706 318, 670 398, 650 478
                                   C 626 574, 622 652, 656 678
                                   C 694 708, 760 678, 796 614
                                   C 824 564, 816 508, 782 496
                                   C 750 484, 718 514, 728 552
                                   C 738 590, 800 598, 864 552"
                            />
                            <Circle cx="556" cy="412" r="24" fill={accentColor} stroke="none" />
                        </G>
                        <SvgText
                            x="80"
                            y="138"
                            textAnchor="middle"
                            fill="#ffffff"
                            fontSize={Math.min(fontSize, 14)}
                            fontWeight="800"
                        >
                            {label}
                        </SvgText>
                    </G>
                )}

                {shape !== "bib" && (
                    <SvgText
                        x="80"
                        y={
                            shape === "bookmark"
                                ? "82"
                                : shape === "seal"
                                    ? "86"
                                    : shape === "christmas"
                                        ? "100"
                                        : "92"
                        }
                        textAnchor="middle"
                        fill="#111827"
                        fontSize={fontSize}
                        fontWeight="800"
                    >
                        {label}
                    </SvgText>
                )}
            </Svg>
        </View>
    );
}