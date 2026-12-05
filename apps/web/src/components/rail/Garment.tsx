// The drawn clothes on the rail. Shapes come from the approved "hanging rail" design.

/** Used when a product has no colour set, so the rail never looks like one flat block. */
const SPARE = [
  '#18181a',
  '#d9d2c2',
  '#1f4530',
  '#66676a',
  '#6d0f2a',
  '#432a21',
  '#8aa8c8',
  '#1a2442',
];

export const garmentColor = (hex: string | null | undefined, index: number) =>
  hex ?? SPARE[index % SPARE.length]!;

const Hanger = ({ x, width }: { x: number; width: number }) => (
  <>
    <path d={`M${x} 28v-9c10-3 8-15 0-13-4 1-5 4-4 6`} fill="none" stroke="#999" strokeWidth="2" />
    <path d={`M${x} 27L${x + width} 50h-6L${x} 37 ${x - width + 6} 50h-6Z`} fill="#c8996a" />
  </>
);

const BODY =
  'M62 70Q88 58 108 52L192 52Q212 58 238 70Q258 82 264 130L282 292 246 300 226 170 224 322Q150 334 76 322L74 170 54 300 18 292 36 130Q42 82 62 70Z';

/** Seen from the front. A product photo, when there is one, hangs in place of the drawing. */
export function FrontGarment({ color, photo }: { color: string; photo: string | null }) {
  return (
    <svg
      viewBox="0 0 300 345"
      preserveAspectRatio="xMidYMin meet"
      className="h-full w-full drop-shadow-lg"
      aria-hidden="true"
    >
      <Hanger x={150} width={62} />
      {photo ? (
        <image
          href={photo}
          x="20"
          y="48"
          width="260"
          height="290"
          preserveAspectRatio="xMidYMin meet"
        />
      ) : (
        <>
          <path d={BODY} fill={color} stroke="#8886" />
          <path
            d="M102 66Q92 26 128 18Q150 8 172 18Q208 26 198 66Q184 100 150 106Q116 100 102 66Z"
            fill={color}
            stroke="#8887"
            strokeWidth="2"
          />
          <path d="M120 56Q122 30 150 30Q178 30 180 56Q168 86 150 94Q132 86 120 56Z" fill="#0006" />
          <path
            d="M138 98q-4 30-2 52M162 98q4 30 2 52"
            stroke="#999"
            strokeWidth="2.5"
            fill="none"
          />
          <path d="M110 220H190L214 288H86Z" fill="none" stroke="#8886" strokeWidth="2" />
          <path
            d="M76 304Q150 316 224 304M20 276l36 8M280 276l-36 8M74 170L66 82M226 170l8-88"
            stroke="#0004"
            strokeWidth="2"
            fill="none"
          />
        </>
      )}
    </svg>
  );
}

/** Seen from the side, as it hangs among the others. */
export function SideGarment({ color }: { color: string }) {
  return (
    <svg
      viewBox="0 0 110 300"
      preserveAspectRatio="xMidYMin meet"
      className="h-full w-full drop-shadow-lg"
      aria-hidden="true"
    >
      <Hanger x={42} width={18} />
      <path
        d="M42 52C70 48 90 70 92 112L97 214Q99 232 86 240L84 256Q54 266 24 256L22 238Q8 234 10 214L16 112Q18 66 42 52Z"
        fill={color}
        stroke="#8886"
      />
      <path d="M30 50Q70 30 94 54Q104 80 80 104Q70 66 30 50Z" fill={color} stroke="#0004" />
      <path
        d="M42 92Q76 140 66 232L42 236Q34 160 42 92"
        fill="none"
        stroke="#0004"
        strokeWidth="1.5"
      />
      <path d="M42 240q12 5 28-2M24 242q30 10 60 0" stroke="#0004" fill="none" />
    </svg>
  );
}
