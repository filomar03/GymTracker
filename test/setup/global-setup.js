// Runs once, before the workers start: they inherit this environment (design D7).
const { execFileSync } = require("node:child_process");
const path = require("node:path");

const { LOCALE, assertDayFirst24h } = require("./locale");

module.exports = async function globalSetup() {
  process.env.TZ = "UTC";
  process.env.LANG = LOCALE;
  process.env.LC_ALL = LOCALE;

  // ICU reads the locale once, at process start: only a fresh process can tell
  // whether this one is honoured.
  const script = `console.log(JSON.stringify(require(${JSON.stringify(path.join(__dirname, "locale.js"))}).probe(undefined)))`;
  const output = execFileSync(process.execPath, ["-e", script], { env: process.env, encoding: "utf8" });
  assertDayFirst24h(JSON.parse(output));
};
