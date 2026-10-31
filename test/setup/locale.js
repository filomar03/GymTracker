/**
 * The locale every display-string assertion depends on (design D7). Pure, so
 * H-06 can run it against a wrong format as well.
 */
const LOCALE = "en_GB.UTF-8";
const BCP47 = "en-GB";

/** The probe instant, 21 Oct 2026 14:32 UTC, as the app's date and time strings. */
function probe(locale) {
  const date = new Date(Date.UTC(2026, 9, 21, 14, 32));
  return {
    date: date.toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" }),
    time: date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }),
  };
}

/** Throws unless `result` is day-first and 24 h. */
function assertDayFirst24h(result) {
  if (result.date !== "21 Oct" || result.time !== "14:32") {
    throw new Error(
      `The test locale must format day-first and 24 h ("21 Oct", "14:32"), got ` +
        `"${result.date}" and "${result.time}". Is ${LOCALE} available to ICU?`,
    );
  }
}

module.exports = { LOCALE, BCP47, probe, assertDayFirst24h };
