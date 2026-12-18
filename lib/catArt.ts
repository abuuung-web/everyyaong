// 화면에 쓰는 고양이 그림. 부드러운 색 덩어리 위에 얇은 선을 살짝 어긋나게 얹는다.
// 점 목록은 "x,y x,y / x,y x,y"처럼 적고, 빗금마다 새 선이 시작된다.

const round = (n: number) => +n.toFixed(1);

/** 점들을 지나는 부드러운 곡선(Catmull-Rom)을 SVG path로 만든다. */
function curve(list: string, closed = false) {
  return list
    .split("/")
    .map((part) => {
      const p = part.trim().split(/\s+/).map((xy) => xy.split(",").map(Number));
      const at = (i: number) => (closed ? p[(i + p.length) % p.length] : p[Math.max(0, Math.min(p.length - 1, i))]);
      let d = `M${p[0].join(" ")}`;
      for (let i = 0; i < (closed ? p.length : p.length - 1); i++) {
        const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, ...c].map(round).join(" ")}`;
      }
      return closed ? `${d}z` : d;
    })
    .join("");
}

const POSE = {
  head: {
    shape: "42,38 70,54 100,50 130,52 160,34 168,80 166,124 140,156 98,166 56,154 32,120 34,78",
    line: "40,110 34,84 40,42 / 40,42 56,50 70,62 / 70,62 98,55 128,61 / 128,61 144,49 162,39 / 162,39 168,78 162,108 / 162,108 146,142 102,154 58,142 40,110 / 60,100 70,105 82,106 / 118,105 130,104 140,97 / 95,122 101,127 107,121 / 101,127 101,135",
  },
  curl: {
    shape: "40,96 64,64 104,48 146,58 174,88 182,126 162,158 116,170 66,166 32,146 26,118",
    line: "96,122 88,112 84,94 / 84,94 72,92 60,96 / 60,96 52,88 43,84 / 43,84 38,98 40,112 / 40,112 42,128 56,136 74,136 90,130 / 70,82 92,62 122,56 150,68 170,94 174,124 158,148 126,160 88,162 56,156 40,142 / 40,142 60,148 88,146 112,136 122,120 116,108 / 150,104 136,112 130,128 138,142 / 47,110 53,114 59,115 / 73,113 79,111 84,106 / 63,121 66,124 69,120 / 66,124 66,129 / 44,121 32,122 / 45,125 34,130",
  },
  loaf: {
    shape: "34,62 52,70 74,68 90,56 100,78 130,74 162,84 182,112 184,146 164,166 110,170 54,168 26,150 24,112",
    line: "40,100 35,84 38,66 / 38,66 48,71 56,78 / 56,78 66,75 76,77 / 76,77 84,69 92,63 / 92,63 98,80 94,98 / 94,98 84,113 66,117 48,111 40,100 / 100,86 126,78 154,86 172,106 178,134 168,156 / 40,112 30,130 34,150 52,162 / 52,162 96,165 136,164 168,156 / 168,156 150,150 124,152 106,158 / 64,160 78,150 94,160 / 48,91 54,95 60,96 / 74,95 80,94 85,89 / 64,102 67,105 70,101 / 67,105 67,110 / 46,102 32,101 / 47,106 33,110 / 88,99 102,95 / 88,103 102,103",
  },
};

const INK = "#1c1c18";
const PAPER = "#f4efe6";
const BLACK = "#2b2b28";
const WHITE = "#fbf8f2";
const RUST = "#c8693f";
const GRAY = "#8d9a9e";
const CHEESE = "#dd8f57";

const patch = (list: string, color: string) => `<path d="${curve(list, true)}" fill="${color}"/>`;
const stripes = (color: string) =>
  `<path d="${curve("86,40 88,78 / 101,40 101,82 / 116,40 114,78 / 20,104 46,106 / 20,124 46,122 / 180,104 156,104 / 180,124 158,122")}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round"/>`;

type Look = { fill: string; ink?: string; marks?: string };

const COAT: Record<string, Look> = {
  치즈: { fill: CHEESE, marks: stripes("#bf6a36") },
  턱시도: { fill: BLACK, ink: PAPER, marks: patch("100,84 116,104 138,130 126,172 74,172 62,130 86,104", WHITE) },
  삼색이: { fill: WHITE, marks: patch("20,20 88,30 84,84 54,104 20,96", RUST) + patch("180,20 122,40 126,84 150,100 184,90", BLACK) },
  카오스: { fill: "#4a3a31", ink: PAPER, marks: patch("110,30 180,20 176,90 136,92 112,70", RUST) + patch("24,110 60,116 74,140 50,170 20,150", RUST) + patch("110,130 140,126 146,150 116,158", RUST) },
  고등어: { fill: GRAY, marks: stripes("#58666c") },
  젖소: { fill: WHITE, marks: patch("20,20 80,40 78,78 40,92 18,80", BLACK) + patch("180,20 130,40 128,70 160,96 184,84", BLACK) },
  올블랙: { fill: BLACK, ink: PAPER },
  올화이트: { fill: WHITE },
  치즈화이트: { fill: CHEESE, marks: patch("100,72 114,98 140,120 132,174 68,174 60,120 86,98", WHITE) + patch("20,20 74,24 70,62 40,74 18,64", WHITE) },
  고등어화이트: { fill: GRAY, marks: stripes("#58666c") + patch("100,76 112,100 140,122 130,174 70,174 60,122 88,100", WHITE) },
};
/** 그림이 아직 없는 외형(새로 제안된 이름 등)에 쓰는 무늬 없는 얼굴. */
const OTHER: Look = { fill: "#c9b99d" };

function draw(pose: keyof typeof POSE, { fill, ink = INK, marks = "" }: Look, stroke: number) {
  const shape = curve(POSE[pose].shape, true);
  // 같은 그림이면 같은 이름이라 여러 번 그려도 서로 어긋나지 않는다.
  const id = `cat-${pose}`;
  return `<svg aria-hidden="true" viewBox="0 0 200 200" style="display:block;width:100%;height:100%;overflow:visible"><defs><clipPath id="${id}"><path d="${shape}"/></clipPath></defs><g transform="translate(-3 3)"><path d="${shape}" fill="${fill}"/><g clip-path="url(#${id})">${marks}</g></g><path d="${curve(POSE[pose].line)}" fill="none" stroke="${ink}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export const catFace = (coat: string) => draw("head", Object.hasOwn(COAT, coat) ? COAT[coat] : OTHER, 5.5);
export const sleepingCat = draw("curl", { fill: RUST }, 1.4);
export const loafCat = draw("loaf", { fill: "#cfc4e4" }, 1.4);
