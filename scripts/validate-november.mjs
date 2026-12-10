import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import issue from "../src/issues/november2026.js";

// Run with PYTHON pointing to a Python environment that has PyMuPDF installed.
const pdfPath = "public/saegyeol-2026-11-anbu.pdf";
const pdfHash = "c80e2a881ee4694c6b59467269ace6e9bdd0ccd3b0cae2b8270a5fc4e767a3b0";
const hash = (value) => createHash("sha256").update(value).digest("hex");
assert.equal(hash(readFileSync(pdfPath)), pdfHash, "The source PDF must stay byte-identical");
if (process.argv.includes("--dist")) {
  assert.equal(hash(readFileSync("dist" + issue.pdfPath)), pdfHash, "Built PDF differs from the original");
}

const extract = `
import json, sys
import pymupdf
with pymupdf.open(sys.argv[1]) as pdf:
    print(json.dumps([page.get_text() for page in pdf]))
`;
const pages = JSON.parse(execFileSync(process.env.PYTHON || "python3", ["-c", extract, pdfPath], {
  encoding: "utf8",
}));
assert.equal(pages.length, 38);

const normalize = (value) => value.replace(/[\p{White_Space}\p{Cf}]/gu, "");
const compare = (first, last, ...fields) => {
  assert.equal(
    normalize(fields.filter((field) => field != null).join("")),
    normalize(pages.slice(first - 1, last).join("")),
    `PDF pp. ${first}–${last}`,
  );
};

assert.equal(issue.slug, "2026-11-anbu");
assert.equal(issue.pdfPath, "/saegyeol-2026-11-anbu.pdf");
assert.equal(issue.pdfActionLabel, "PDF 원본 보기");
assert.equal(issue.pdfDownload, true);
assert.equal(issue.prefaceFormat, "prose-normal");
assert.equal(issue.openingEntry, undefined, "Preface uses the issue anchor");
assert.deepEqual(issue.editorNotes, [], "Editorial articles belong in their original TOC position");
compare(1, 1, `새결 ${issue.label} <${issue.theme}>`, issue.edition, `편집위원: ${issue.editors.join(", ")}`);
compare(2, 3, issue.prefaceSectionTitle, issue.prefaceTitle, issue.preface);
assert.ok(issue.preface.endsWith("2026년 11월\n\n새결 일동"));

const sections = [
  [4, [[5, 5], [6, 7], [8, 8], [9, 9]]],
  [10, [[11, 12], [13, 14], [15, 16]]],
  [17, [[18, 19], [20, 20], [21, 22], [23, 24], [25, 25]]],
  [26, [[27, 28], [29, 31]]],
  [32, [[33, 33]]],
  [34, [[35, 36], [37, 37]]],
  [38, [[38, 38]]],
];
const types = ["창작", "창작", "창작", "독자 감상", "기념 기록", "편집위원의 말", "맺음말"];
assert.equal(issue.sections.length, sections.length);
const works = issue.sections.flatMap((section) => section.works);
assert.equal(works.length + 1, 19);
assert.equal(new Set(["preface", ...works.map((work) => work.id)]).size, 19);
assert.deepEqual(
  Object.fromEntries([...new Set(types)].map((type) => [type, works.filter((work) => work.type === type).length])),
  { 창작: 12, "독자 감상": 2, "기념 기록": 1, "편집위원의 말": 2, 맺음말: 1 },
);

const archivedSlugs = [
  "2026-05-gaehwa", "2026-06-yeoreum", "2026-07-bisang",
  "2026-08-cheongchun", "2026-09-saek", "2026-10-nurak",
];

const checkProse = (body) => {
  assert.ok(body?.trim(), "Missing prose body");
  for (const paragraph of body.split("\n\n")) {
    assert.ok(paragraph.trim() && !paragraph.includes("\n"), "Empty or hard-wrapped prose paragraph");
  }
};

checkProse(issue.preface);
for (const [index, [headingPage, ranges]] of sections.entries()) {
  const section = issue.sections[index];
  assert.equal(section.works.length, ranges.length);
  if (headingPage !== 38) compare(headingPage, headingPage, section.title, section.introduction);
  if (section.introduction) checkProse(section.introduction);

  for (const [position, [first, last]] of ranges.entries()) {
    const work = section.works[position];
    const { authorNote, authorBio, subsections, issueLinks, afterIssueLinks } = work;
    assert.match(work.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/u);
    assert.equal(work.type, types[index]);
    assert.ok(work.body?.trim() || subsections?.length, `Missing body of ${work.title}`);
    if (work.format === "prose" && work.body) checkProse(work.body);
    if (authorNote) checkProse(authorNote.body);
    if (authorBio) checkProse(authorBio.body);
    if (afterIssueLinks) checkProse(afterIssueLinks);
    if (subsections) for (const item of subsections) checkProse(item.body);

    compare(first, last, work.title, first === 38 ? undefined : work.author, work.body,
      authorNote?.title, authorNote?.body, authorBio?.title, authorBio?.body,
      ...subsections?.flatMap((item) => [item.title, item.subtitle, item.body]) ?? [],
      ...issueLinks?.map((item) => item.title) ?? [], afterIssueLinks);
  }
}

const byId = (id) => works.find((work) => work.id === id);
assert.equal(byId("yeoseot-horeul-ilgeumyeo").subsections.length, 6);
assert.deepEqual(works.find((work) => work.type === "기념 기록").issueLinks.map((link) => link.slug), archivedSlugs);
assert.equal(byId("geudaewa-naui-geori").authorNote.title, "작가의 말 :");
assert.match(byId("golmol").authorBio.body, /국문신문부 - 하나고등학교의 신문부/u);
assert.ok(byId("banghwanghaneun-naege").body.startsWith("xxxx년 xx월 xx일\n\n"));
assert.ok(byId("sseulsseulham-ui-ongi").body.startsWith("절이 저물어갈수록 마음은 이상하게 조용해진다."));
assert.ok(byId("yeoreobunkke-jeonhaneun-ttatteuthan-mal").body.includes("\n\n그 따뜻함은 세상과 사람을 하나로 연결\n\n"));
assert.ok(byId("maecheummal").body.endsWith("다음 호의 원고를 기다립니다.\n\n새결 일동"));

// Snapshot of the transcription reviewed against the rendered pages.
// Whitespace is significant here, including the page joins, verse and paragraphs.
const layout = [
  ["머리말", issue.preface],
  ...issue.sections.flatMap(({ title, introduction, works }) => [
    ...(introduction ? [[title, introduction]] : []),
    ...works.map(({ title, format, body, authorNote, authorBio, subsections, issueLinks, afterIssueLinks }) =>
      [title, format, body, authorNote, authorBio, subsections, issueLinks, afterIssueLinks]),
  ]),
];
assert.equal(hash(JSON.stringify(layout)), "369186913d3686ecc4527519366719f494d58e56c7e28a7e34d6ae6cdcf99f6a",
  "Visually reviewed line, stanza or paragraph structure changed");

const baseline = "50fc5507f0b673236aa6a474608732dd505b9b1a";
const originalFile = (file) => execFileSync("git", ["show", `${baseline}:${file}`]);
for (const file of [
  ...["july", "august", "september", "october"].map((month) => `src/issues/${month}2026.js`),
  ...archivedSlugs.map((slug) => `public/saegyeol-${slug}.pdf`),
]) {
  assert.equal(hash(readFileSync(file)), hash(originalFile(file)), `Previous issue changed: ${file}`);
}
function inlineIssues(source) {
  const start = source.indexOf('    id: "saegyeol-2026-06-yeoreum",');
  assert.notEqual(start, -1, "Missing June issue");
  return source.slice(start, source.indexOf("\n];", start));
}
assert.equal(inlineIssues(readFileSync("src/App.jsx", "utf8")), inlineIssues(originalFile("src/App.jsx").toString()));

console.log("November validation passed: all 38 PDF pages and 19 entries, exact layout, archives and PDF integrity.");
