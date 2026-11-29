import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ProgressBar from "../components/shared/ProgressBar";

// Do not import ./index: it synchronizes native app settings on import.
// These are the same engine options and local resources, without native/UI code.
const resources: Record<string, { translation: Record<string, unknown> }> = {};
const locales = new URL("./locales/", import.meta.url);
for (const locale of readdirSync(locales)) {
  resources[locale] = {
    translation: JSON.parse(
      readFileSync(new URL(`${locale}/translation.json`, locales), "utf8"),
    ),
  };
}
const engine = i18next.createInstance();
await engine.use(initReactI18next).init({
  resources,
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});
assert(Object.keys(resources).length > 1);
engine.addResourceBundle("en", "translation", {
  securityFixture: {
    greeting: "Hello {{name}}",
    count_one: "{{count}} item",
    count_other: "{{count}} items",
  },
});
assert.equal(
  engine.t("securityFixture.greeting", { name: "<writer>" }),
  "Hello <writer>",
);
assert.equal(engine.t("securityFixture.count", { count: 1 }), "1 item");
assert.equal(engine.t("securityFixture.count", { count: 2 }), "2 items");
await engine.changeLanguage("not-a-configured-locale");
assert.equal(
  engine.t("securityFixture.greeting", { name: "writer" }),
  "Hello writer",
);

// GHSA-6jcc-5g8w-32mx: a deep merge must not recurse into inherited built-ins.
// This test runs in its own process, never in an app or persistent user session.
const originalCall = Object.prototype.hasOwnProperty.call;
const originalApply = Object.prototype.toString.apply;
const originalBind = Object.prototype.valueOf.bind;
engine.addResourceBundle(
  "en",
  "translation",
  {
    hasOwnProperty: { call: "fixture-corruption" },
    toString: { apply: "fixture-corruption" },
    valueOf: { bind: "fixture-corruption" },
  },
  true,
  true,
);
assert.equal(Object.prototype.hasOwnProperty.call, originalCall);
assert.equal(Object.prototype.toString.apply, originalApply);
assert.equal(Object.prototype.valueOf.bind, originalBind);
assert.equal(
  Object.prototype.hasOwnProperty.call({ safe: true }, "safe"),
  true,
);
assert.equal(engine.t("securityFixture.count", { count: 2 }), "2 items");
const single = renderToStaticMarkup(
  createElement(ProgressBar, {
    progress: [{ id: "fixture", percentage: 21 }],
    showSpeed: true,
  }),
);
assert(
  single.includes(engine.t("modelSelector.downloading", { percentage: 21 })),
);
const multiple = renderToStaticMarkup(
  createElement(ProgressBar, {
    progress: [
      { id: "first", percentage: 10 },
      { id: "second", percentage: 20 },
    ],
  }),
);
assert(
  multiple.includes(
    engine.t("modelSelector.downloadingMultiple", { count: 2 }),
  ),
);
console.log(
  "i18n: resource loading, interpolation, plurals, fallback and built-in integrity passed",
);
