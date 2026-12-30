import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import issue from "../src/issues/december2026.js";
import { getNextPublishDate } from "../src/utils/date.js";

// Run with PYTHON pointing to an environment with PyMuPDF.
const pdfPath = "public" + issue.pdfPath;
const hash = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
const original = "86c1ce93dc94caf0a80e385dcfc24a419a2e2b36da9b2879741e9ec9881bb92c";
assert.equal(hash(pdfPath), original);
if (process.argv.includes("--dist")) assert.equal(hash("dist" + issue.pdfPath), original);

const extract = String.raw`
import json, sys, pymupdf
pages = []
with pymupdf.open(sys.argv[1]) as pdf:
    for page in pdf:
        lines = []
        for block in page.get_text("rawdict")["blocks"]:
            for line in block.get("lines", []):
                chars = [c for span in line["spans"] for c in span["chars"] if c["c"] != "\u200b"]
                text = ""
                for i, char in enumerate(chars):
                    # The survey uses positioned glyphs in place of some spaces.
                    if page.number in (19, 20) and i and char["c"] != " " and chars[i-1]["c"] != " " and char["origin"][0] - chars[i-1]["bbox"][2] > 1.15:
                        text += " "
                    text += char["c"]
                lines.append(text)
        pages.append(lines)
print(json.dumps(pages))
`;
const pages = JSON.parse(execFileSync(process.env.PYTHON || "python3", ["-c", extract, pdfPath], {
  encoding: "utf8",
}));
assert.equal(pages.length, 45);
const normalize = (s) => s.replace(/[\p{White_Space}\p{Cf}]/gu, "");
const covered = new Set();
function compare(first, last, ...fields) {
  for (let page = first; page <= last; page++) {
    assert.ok(!covered.has(page), "Repeated page " + page);
    covered.add(page);
  }
  const source = pages.slice(first - 1, last).flat().join("");
  assert.equal(normalize(fields.join("")), normalize(source), "PDF pp. " + first + "–" + last);
}
assert.equal(issue.slug, "2026-12-wiro");
assert.equal(issue.pdfPath, "/saegyeol-2026-12-wiro.pdf");
assert.equal(issue.publishedAt, "2026-12-31");
assert.equal(issue.edition, undefined);
assert.equal(issue.openingEntry, undefined);
assert.equal(getNextPublishDate(new Date("2026-12-31T00:00:00+09:00")).toISOString(), "2027-01-30T15:00:00.000Z");
compare(1, 1, "새결", issue.label, "<", issue.theme, ">편집위원:", issue.editors.join(", "));
compare(2, 2, issue.prefaceTitle, issue.preface);
assert.equal(issue.editorNotes.length, 2);
issue.editorNotes.forEach(({ author, body }, i) => {
  assert.equal(author, issue.editors[i]);
  assert.ok(body.endsWith("편집위원 " + author));
  compare(3 + i, 3 + i, i === 0 ? "편집위원의 말" : "", body);
});

// Page ranges and stanza lengths read from the rendered pages.
// The letter has two empty lines before "부디, 잘 지내세요."
const sections = [
  [5, [[6, 7], [8], [9], [10, 11], [12, 13], [14], [15], [16], [17], [18]]],
  [19, [[20, 21], [22, 23]]],
  [24, [[26, 27], [28], [29, 30], [31]]],
  [32, [[33, 34], [35], [36], [37, 38], [39], [40], [41]]],
  [42, [[43, 44]]],
  [45, [[45]]],
];
const stanzas = {
  6: [3, 2, 2, 3, 3, 4, 1, 1, 1, 1, 4, 2, 2, 2, 3, 1, 1],
  8: [7, 6], 9: [6, 5, 5, 2], 14: [12], 15: [2, 2, 3, 1, 2, 1, 2, 2, 3, 2],
  16: [2, 4, 3, 5], 17: [2, 3, 1, 3, 2, 1, 4, 2, 2], 28: [8], 31: [8],
  33: [5, 4, 6, 6, 4, 4, 4], 36: [4, 5, 5, 5, 3],
  37: [1, 1, 6, 3, 4, 1, 3, 3, 4, 1, 7, 2],
  39: [4, 4, 4, 4, 4, 4], 40: [4, 4, 4, 3, 3], 41: [2, 4, 4, 5, 3, 2],
};
const mixed = { 10: [1, 1, 4, 1, 4, 1, 3, 1, 1, 3, 2, 2, 2], 12: [1, 1, 5, 1, 3, 1, 4, 1, 3, 1, 1, 2, 2, 1], 26: [1, 2, 3, 3, 1, 1, 1, 1, 1, 1, 1], 43: [1, 1, 1, 1, 1, 1, 1, 2] };
const entries = [...issue.editorNotes];
const prose = [issue.preface, ...issue.editorNotes.map((note) => note.body)];
assert.equal(issue.sections.length, sections.length);
assert.deepEqual([
  issue.prefaceSectionTitle, issue.editorSectionTitle,
  ...issue.sections.map((section) => section.tocTitle || section.title),
], [
  "머리말", "편집위원의 말", "1부 | 위로", "특집 | 책이 건넨 위로",
  "학교 초대석 | 압구정고등학교 독서토론부 은가비", "2부 | 자유", "에필로그", "맺음말",
]);
sections.forEach(([page, ranges], i) => {
  const section = issue.sections[i];
  assert.equal(section.title, pages[page - 1][0]);
  assert.equal(section.works.length, ranges.length);
  if (page !== 45) compare(page, page, section.title);
  if (page === 24) {
    const intro = section.introEntry;
    assert.equal(intro.title, pages[24][0] + " 소개");
    assert.deepEqual(intro.participants.map(({ name }) => name), section.works.map(({ author }) => author));
    compare(25, 25, pages[24][0], intro.body, ...intro.participants.flatMap(({ name, body }) => [name, body]));
    prose.push(intro.body, ...intro.participants.map(({ body }) => body));
    entries.push(intro);
  }
  section.works.forEach((work, j) => {
    const [first, last = first] = ranges[j];
    const { title, author, body, format } = work;
    entries.push(work);
    assert.equal(title, pages[first - 1][0]);
    assert.equal(author, first === 45 ? "새결 일동" : pages[first - 1][1]);
    compare(first, last, title, first === 45 ? "" : author, body);
    const lines = pages.slice(first - 1, last).flat().slice(2);
    if (stanzas[first]) {
      assert.equal(format, "poetry");
      const verse = stanzas[first].map((count) => lines.splice(0, count).join("\n"));
      if (first === 37) verse[9] = "\n" + verse[9];
      assert.equal(lines.length, 0);
      assert.equal(body, verse.join("\n\n"), title + " verse lines and stanzas");
    } else if (mixed[first]) {
      assert.equal(format, "mixed");
      assert.deepEqual(body.split("\n\n").map((p) => p.split("\n").length), mixed[first], title);
    } else {
      assert.equal(format, "prose");
      prose.push(body);
    }
  });
});
for (const body of prose) {
  assert.ok(body.trim() && !/\p{Cf}|\uFFFD/u.test(body));
  assert.ok(body.split("\n\n").every((p) => p.trim() && !p.includes("\n")));
}
assert.equal(covered.size, 45);
assert.equal(entries.length, 28);
assert.equal(new Set(entries.map(({ id }) => id)).size, 28);
assert.equal(new Set(entries.map(({ body }) => body)).size, 28);
console.log("December validation passed: 45 pages, 27 works, club introduction, preface, verse and prose.");
