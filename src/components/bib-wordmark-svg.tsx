import Svg, { Circle, G, Path } from "react-native-svg";

type BibWordmarkSvgProps = {
    color?: string;
    height?: number;
};

export function BibWordmarkSvg({
    color = "#000000",
    height = 24,
}: BibWordmarkSvgProps) {
    // Proporción aproximada del bounding box del trazado manuscrito "bib"
    const aspectRatio = 700 / 390;
    const width = Math.round(height * aspectRatio);

    return (
        <Svg
            width={width}
            height={height}
            viewBox="164 290 700 415"
            fill="none"
            accessibilityLabel="bib"
        >
            <G
                fill="none"
                stroke={color}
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
                <Circle cx="556" cy="412" r="24" fill={color} stroke="none" />
            </G>
        </Svg>
    );
}