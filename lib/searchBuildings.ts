import { BUILDINGS, type Building } from "./data";

// 학생들이 부르는 이름. 정식 이름의 일부를 별명으로 바꿔 함께 검색한다.
const NICKNAMES: [string, string[]][] = [
  ["공과대학", ["공대"]],
  ["농업생명과학대학", ["농대", "농생대"]],
  ["예술대학", ["예대"]],
  ["자연과학대학", ["자연대"]],
  ["인문대학", ["인문대"]],
  ["사회과학대학", ["사회대", "사과대"]],
  ["생활과학대학", ["생활대", "생과대"]],
  ["경상대학", ["경상대", "상대"]],
  ["사범대학", ["사범대", "사대"]],
  ["의과대학", ["의대"]],
  ["치과대학", ["치대"]],
  ["약학대학", ["약대"]],
  ["간호대학", ["간호대"]],
  ["법학전문대학원", ["로스쿨", "법전원", "법대"]],
  ["생활관", ["기숙사", "긱사"]],
  ["중앙도서관", ["중도"]],
  ["건지광장 문회루", ["분수대"]],
  ["학생타운", ["학생회관", "제1학생회관"]],
];

const squash = (text: string) => text.toLowerCase().replace(/[\s()·,.-]/g, "");

const INDEX = BUILDINGS.map((building) => ({
  building,
  names: [building.name, ...NICKNAMES.flatMap(([formal, nicks]) => (building.name.includes(formal) ? nicks.map((nick) => building.name.replace(formal, nick)) : []))].map(squash),
}));

export function searchBuildings(query: string): Building[] {
  const q = squash(query);
  return INDEX.filter(({ names }) => names.some((name) => name.includes(q))).map(({ building }) => building);
}
