import { encode } from "uqr";

type Props = { text: string; label: string };

/** A QR code, drawn here so what it holds isn't sent anywhere. Dark on white in both themes, as scanners expect. */
export const QrCode = ({ text, label }: Props) => {
  const { size, data } = encode(text, { ecc: "M", border: 4 });
  const path = data
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")))
    .join("");
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="size-52"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
};
