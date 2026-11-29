import "./FlagWave.css";

const SLICES = 60;
const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20" preserveAspectRatio="none">' +
  '<rect width="12" height="20" fill="#008751"/>' +
  '<rect x="12" width="18" height="10" fill="#FCD116"/>' +
  '<rect x="12" y="10" width="18" height="10" fill="#E8112D"/></svg>';
const FLAG = `url("data:image/svg+xml,${encodeURIComponent(SVG)}")`;

type Props = { width?: number; height?: number; amplitude?: number; speed?: number };

export default function FlagWave({ width = 320, height = 200, amplitude = 26, speed = 2.2 }: Props) {
  return (
    <div
      className="flag-wave"
      style={{ width, height, ["--amp" as string]: `${amplitude}px`, ["--speed" as string]: `${speed}s` }}
    >
      {Array.from({ length: SLICES }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 100) / SLICES}%`,
            width: `${100 / SLICES + 0.5}%`,
            backgroundImage: FLAG,
            backgroundSize: `${SLICES * 100}% 100%`,
            backgroundPosition: `${(i / (SLICES - 1)) * 100}% 0`,
            animationDelay: `${-i * 0.07}s`,
            ["--k" as string]: i / SLICES,
          }}
        />
      ))}
    </div>
  );
}
