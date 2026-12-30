const assert = require("node:assert/strict");
const ts = require("typescript"),
  fs = require("node:fs");
function load(name, imports = {}) {
  const src = fs.readFileSync(
    __dirname + "/../../src/community/" + name + ".ts",
    "utf8",
  );
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  });
  const out = {};
  new Function("exports", "require", outputText)(out, (key) => imports[key]);
  return out;
}
const summary = load("digest");
const { digest, pickMeeting } = summary;
const r = digest([
  "讨论发布计划。决定周五上线。",
  "小王负责提交报告。",
  "小王负责提交报告。",
  "尚未决定是否回滚。",
]);
assert.deepEqual(r.decisions, ["决定周五上线。"]);
assert.deepEqual(r.actions, ["小王负责提交报告。"]);
assert.deepEqual(digest([]).points, []);
assert.equal(pickMeeting([]), undefined);
assert.equal(pickMeeting([{ id: 1 }, { id: 2 }]), undefined);
assert.equal(pickMeeting([{ id: 7 }]).id, 7);
console.log("meeting selection and summary tests passed");
const data = new Map();
global.localStorage = {
  getItem: (k) => data.get(k),
  setItem: (k, v) => data.set(k, v),
};
global.window = new EventTarget();
let requests = 0,
  fail = false,
  errors = 0;
const b = load("bridge", {
  "./digest": summary,
  "@/i18n/text": { uiText: (key) => key },
  sonner: {
    toast: {
      error() {
        errors++;
      },
      success() {},
    },
  },
  "@tauri-apps/api/core": {
    invoke: async (cmd, params) => {
      assert.equal(cmd, "fs_publish");
      assert.equal("cli" in params, false);
      requests++;
      if (fail) throw Error("failure");
      return "doc42";
    },
  },
});
async function run() {
  const m = { id: "123", title: "项目/周会" };
  async function record(id, lines = ["小张负责跟进。"]) {
    b.select(m);
    b.startLinked();
    await b.finishLinked(id, lines);
  }
  await record("local");
  assert.equal(requests, 0);
  data.set("community.feishu", "oauth");
  await record("off");
  assert.equal(requests, 0);
  data.set("community.sync.oauth", "yes");
  await record("legacy");
  assert.equal(requests, 0);
  data.set("community.documents", "yes");
  await record("blank", []);
  assert.equal(requests, 0);
  await record("live");
  await record("live");
  assert.equal(requests, 1);
  assert.equal(
    JSON.parse(data.get("community.meeting.live")).documentId,
    "doc42",
  );
  fail = true;
  await record("failed");
  await record("failed");
  assert.equal(requests, 2);
  assert.equal(errors, 1);
  assert.match(data.get("community.meeting.failed"), /负责跟进/);
  b.select(m);
  assert.equal(b.startLinked(), "项目-周会");
  data.set("community.feishu", "off");
  await b.finishLinked("changed", ["决定发布。"]);
  assert.equal(requests, 2);
  console.log(
    "local fallback, opt-in, empty, duplicate, failure and mode switch passed",
  );
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

async function checkCliJobs() {
  const {readJob, runJob, updateJob} = load("cliJobs");
  let complete;
  const pending = runJob("A:codex", () => new Promise(resolve => {complete=resolve;}));
  assert.ok(readJob("A:codex").started);
  let duplicate = false;
  await runJob("A:codex", async()=>{duplicate=true;return "duplicate";});
  assert.equal(duplicate,false);
  await runJob("B:codex", async()=>"B result");
  complete("A result");
  await pending;
  assert.equal(readJob("B:codex").text,"B result");
  assert.equal(readJob("A:codex").text,"A result");
  assert.equal(readJob("A:claude"),undefined);
  updateJob("A:codex",{text:"edit"});
  await runJob("A:codex",async()=>null);
  await runJob("A:codex",async()=>{throw "timeout";});
  assert.equal(readJob("A:codex").text,"edit");
  assert.equal(readJob("A:codex").error,"timeout");
  console.log("CLI job isolation, cancel, duplicate and timeout tests passed");
}
checkCliJobs().catch(err=>{console.error(err); process.exitCode=1;});
