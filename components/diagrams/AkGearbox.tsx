import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

type Props = { width: number; height: number };

/**
 * The opened AK gearbox, side view: a placeholder diagram (from the brief's
 * gearbox.svg) until the photo of an opened gearbox arrives. Same 1600 × 620
 * frame as the unit photo, so pins are placed the same way, in % of it.
 */
export function AkGearboxDiagram({ width, height }: Props) {
  return (
    <Svg width={width} height={height} viewBox="0 0 1600 620">
      <G fill="#dfe2e1" stroke="#6a7073" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
        <Path d="M270 130H1190V345H1130V545H1010L960 520H880L850 545H440L400 480V345H270Z" fill="#eceeed" />
        <Path d="M1190 215H1310V265H1190Z" fill="#c4c9c8" />
        <Rect x={820} y={160} width={370} height={160} rx={8} fill="#c4c9c8" />
        <Rect x={620} y={185} width={240} height={110} rx={6} />
        <Path d="M640 295V318M670 295V318M700 295V318M730 295V318M760 295V318" />
        <Rect x={290} y={190} width={40} height={100} rx={6} fill="#c4c9c8" />
        <Path d="M330 285L360 195L390 285L420 195L450 285L480 195L510 285L540 195L570 285L600 195L620 285" fill="none" />
        <G strokeDasharray="15 9" strokeWidth={13}>
          <Circle cx={500} cy={440} r={48} />
          <Circle cx={630} cy={430} r={66} />
          <Circle cx={785} cy={430} r={72} />
        </G>
        <G fill="#ffffff">
          <Circle cx={500} cy={440} r={14} />
          <Circle cx={630} cy={430} r={16} />
          <Circle cx={785} cy={430} r={18} />
        </G>
        <Path d="M930 400H1080V440H930ZM985 440C985 480 975 500 950 510" fill="#c4c9c8" />
      </G>
    </Svg>
  );
}
