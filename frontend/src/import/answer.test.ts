// A plan out of a pasted chat answer (#695): between sentences, in a code block, in two parts; and what is said about one
// that was cut off, is broken or is no plan at all.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AI_PROMPT } from "./ai-prompt.ts";
import { AnswerError, MAX_PASTE, planFromAnswer } from "./answer.ts";

const plan = { format: "home3d-import", floors: [{ name: 'Ground "floor" {1}', rooms: [{ name: "Hall }", points: [[0, 0], [4, 0], [4, 3], [0, 3]] }] }] };
const json = JSON.stringify(plan, null, 1);
const fails = (s: string): string => {
  try {
    planFromAnswer(s);
  } catch (err) {
    assert.ok(err instanceof AnswerError);
    return err.near ? `${err.message} ${err.near}` : err.message;
  }
  return "read";
};

test("the plan is found alone, between sentences and in a code block", () => {
  for (const s of [json, `Here is {your} plan:\n\n${json}\n\nTell me what to change :-}`, `Sure!\n\`\`\`json\n${json}\n\`\`\`\nDone.`, `{"plan": ${json}}`]) assert.deepEqual(planFromAnswer(s), plan);
});

test("the last of several plans counts, and the prompt's own example never does", () => {
  const second = JSON.stringify({ ...plan, facade_color: "#ffffff" });
  assert.equal(planFromAnswer(`${json}\nBetter:\n${second}`).facade_color, "#ffffff");
  assert.deepEqual(planFromAnswer(`${AI_PROMPT}\n\nMe: go\n\n${json}`), plan);
  assert.equal(fails(AI_PROMPT), "paste_prompt");
});

test("small slips of an AI are forgiven: a comma too many, typographic quotes, comments", () => {
  assert.equal((planFromAnswer('{“format”: “home3d-import”, “floors”: [{"name": "A",}],}').floors as object[]).length, 1);
  assert.equal((planFromAnswer('{\n// the plan\n"format": "home3d-import", "floors": [] }').floors as object[]).length, 0);
});

test("an answer in two parts is put together", () => {
  const cut = json.indexOf("points") + 12;
  assert.deepEqual(planFromAnswer(`\`\`\`json\n${json.slice(0, cut)}\n\`\`\`\n\`\`\`json\n${json.slice(cut)}\n\`\`\``), plan);
  assert.deepEqual(planFromAnswer(json.slice(0, cut) + json.slice(cut)), plan);
});

test("what is wrong is said: nothing pasted, no plan, cut off, broken, far too long", () => {
  assert.equal(fails("  \n "), "paste_empty");
  assert.equal(fails("I cannot read the picture."), "paste_none");
  assert.equal(fails('{"some": "json"}'), "paste_none");
  for (const at of [40, 70, json.length - 12, json.length - 3]) assert.equal(fails(json.slice(0, at)), "paste_cut", String(at));
  assert.equal(fails(`\`\`\`json\n${json.slice(0, 90)}\n\`\`\``), "paste_cut");
  // an older whole plan above does not stand in for the one that was cut
  assert.equal(fails(`${json}\nBetter:\n${json.slice(0, 80)}`), "paste_cut");
  assert.match(fails(json.replace('"rooms"', "rooms")), /^paste_broken .*rooms/);
  assert.equal(fails("x".repeat(MAX_PASTE + 1)), "paste_large");
});

test("a hostile text takes no long time", () => {
  const start = performance.now();
  fails("{".repeat(MAX_PASTE));
  fails('{"floors":['.repeat(150_000));
  fails('{"a":1}'.repeat(250_000));
  assert.ok(performance.now() - start < 4000, `${performance.now() - start} ms`);
});
