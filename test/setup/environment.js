const NativeEnvironment = require("jest-expo/src/preset/nativeEnvironment.js");

const { BCP47 } = require("./locale");

/**
 * The preset's environment plus what test code cannot do from inside Jest's
 * sandbox (design D7):
 * - `process` is a copy there, so assigning its `env.TZ` would not reach Node;
 *   `__setProcessTimeZone` assigns the real one.
 * - ICU reads the locale once at process start, so a run in band (one test file,
 *   for example) keeps the locale of the shell. `undefined` locales are therefore
 *   pinned on the sandbox's `Date` too.
 */
class TestEnvironment extends NativeEnvironment {
  constructor(config, context) {
    super(config, context);
    this.global.__setProcessTimeZone = (tz) => {
      process.env.TZ = tz;
    };
    const proto = this.global.Date.prototype;
    for (const name of ["toLocaleDateString", "toLocaleTimeString", "toLocaleString"]) {
      const original = proto[name];
      proto[name] = function (locale, options) {
        return original.call(this, locale ?? BCP47, options);
      };
    }
  }
}

module.exports = TestEnvironment;
module.exports.TestEnvironment = TestEnvironment;
