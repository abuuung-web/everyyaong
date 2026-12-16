import type { Coat } from "./data";

// 실제 사진이 쌓이기 전까지 쓰는 외형별 그림.
const ORANGE = "#f2a041";
const RUST = "#c9702a";
const GRAY = "#98a09f";
const DARK = "#4d5654";
const BLACK = "#2b2d30";
const WHITE = "#fbfaf6";

const stripes = (c: string) =>
  `<g stroke="${c}" stroke-width="11" stroke-linecap="round" fill="none">
    <path d="M200 112v42M172 118l6 32M228 118l-6 32M92 214l36 6M94 244l34-2M308 214l-36 6M306 244l-34-2"/>
    <path d="M118 345l34 10M112 378l38 4M282 345l-34 10M288 378l-38 4"/></g>`;
const muzzle = `<path d="M200 168c-16 30-62 50-62 84 0 32 30 46 62 46s62-14 62-46c0-34-46-54-62-84z" fill="${WHITE}"/><ellipse cx="200" cy="372" rx="46" ry="62" fill="${WHITE}"/>`;
const patch = (d: string, c: string) => `<path d="${d}" fill="${c}"/>`;
const LEFT = "M70 90h108c10 50-8 104-50 122-30 12-58 4-58-20z";
const RIGHT = "M330 90H236c-6 44 8 88 44 104 28 10 50 2 50-20z";
const BODY = "M232 310h90v100h-70c-28-24-36-70-20-100z";

const LOOK: Record<Coat, { base: string; marks: string; bg: string; eye: string }> = {
  치즈: { base: ORANGE, marks: "", bg: "#cfe6da", eye: "#3c7a4a" },
  턱시도: { base: BLACK, marks: muzzle, bg: "#f6d58a", eye: "#d9c23a" },
  삼색이: { base: WHITE, marks: patch(LEFT, ORANGE) + patch(RIGHT, BLACK) + patch(BODY, ORANGE), bg: "#b9d6e6", eye: "#4d8a56" },
  카오스: {
    base: "#3a302c",
    marks: patch("M200 90h130v90c-40 10-70 60-130 40 22-40-14-80 0-130z", RUST) + patch("M90 250c40-14 60 20 84 44-30 14-70 6-84-44zM130 330c50 0 70 30 60 80h-70z", ORANGE),
    bg: "#dfe3c4",
    eye: "#d9a93a",
  },
  고등어: { base: GRAY, marks: stripes(DARK), bg: "#f3d9c6", eye: "#8fae3c" },
  젖소: { base: WHITE, marks: patch(LEFT, BLACK) + patch(RIGHT, BLACK) + patch(BODY, BLACK), bg: "#bfe0c8", eye: "#5b8a3f" },
  올블랙: { base: BLACK, marks: "", bg: "#c9d4ee", eye: "#e8c93f" },
  올화이트: { base: WHITE, marks: "", bg: "#9fc3b1", eye: "#4f8fc0" },
  치즈태비: { base: ORANGE, marks: stripes(RUST), bg: "#d5dff0", eye: "#6a8a35" },
  고등어화이트: { base: GRAY, marks: stripes(DARK) + muzzle, bg: "#f2e2a6", eye: "#5f9a58" },
};

export function catPicture(coat: Coat) {
  const { base, marks, bg, eye } = LOOK[coat];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
<defs><clipPath id="c"><path d="M96 200L88 84c-1-12 10-16 18-8l54 44c26-8 54-8 80 0l54-44c8-8 19-4 18 8l-8 116c10 60-40 104-104 104S86 260 96 200z"/><ellipse cx="200" cy="400" rx="112" ry="116"/></clipPath></defs>
<rect width="400" height="400" fill="${bg}"/>
<g clip-path="url(#c)"><rect width="400" height="400" fill="${base}"/>${marks}
<path d="M104 112l34 26-30 34zM296 112l-34 26 30 34z" fill="#e9a3a0" opacity=".75"/>
<path d="M112 292c50 26 126 26 176 0v14c-50 24-126 24-176 0z" fill="#000" opacity=".12"/></g>
<g><ellipse cx="152" cy="212" rx="20" ry="22" fill="${eye}"/><ellipse cx="248" cy="212" rx="20" ry="22" fill="${eye}"/>
<ellipse cx="152" cy="212" rx="8" ry="18" fill="#14181a"/><ellipse cx="248" cy="212" rx="8" ry="18" fill="#14181a"/>
<circle cx="158" cy="203" r="5" fill="#fff"/><circle cx="254" cy="203" r="5" fill="#fff"/>
<path d="M189 244h22l-11 12z" fill="#e58a8a"/>
<path d="M200 256c0 14-20 16-26 6M200 256c0 14 20 16 26 6" stroke="#8a7f7a" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M120 250l-58-10M122 264l-56 8M280 250l58-10M278 264l56 8" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/></g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
