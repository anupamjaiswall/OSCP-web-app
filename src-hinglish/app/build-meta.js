/* Hand-maintained fallback (Round 2 #622): NOT generated — the build only
   substitutes the sessionSchema literal in the OUTPUT artifact from
   src/data/build.json. Keep the literal below in sync with build.json;
   tests/import-safety.mjs guards the agreement. */
window.OSCP_BUILD=Object.freeze({
  version:'__OSCP_VERSION__',
  label:'__OSCP_VERSION_LABEL__',
  date:'__OSCP_BUILD_DATE__',
  sessionSchema:19
});
const SESSION_SCHEMA_VERSION=window.OSCP_BUILD.sessionSchema;
/* R2-401: runtime copy of src/data/point-units.json (inlined: the built
   artifact is one offline file, so no fetch is possible). Bank + Router
   read this; keep the JSON and this literal in sync. */
window.OSCP_POINT_UNITS=Object.freeze({adSet:{max:40,local:10,proof:10,dc:20},standalone:{local:10,proof:10,full:20},bankFlags:{local:10,proof:10,'ad-local':10,'ad-proof':10,'ad-dc':20}});