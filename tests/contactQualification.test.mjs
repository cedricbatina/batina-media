import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  deliverContactNotification,
  qualifyContactPayload,
  storeContactMessage,
} from "../server/utils/contactQualification.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const valid = {
  name: "Amina",
  email: "amina@example.com",
  org: "Atelier",
  projectType: "platform",
  budget: "",
  timeline: "",
  message: "Une application métier à qualifier.",
  locale: "fr-FR",
};

test("rejects a malformed payload and an unknown project type", () => {
  assert.equal(qualifyContactPayload(null).statusMessage, "Invalid contact payload");
  assert.equal(qualifyContactPayload([]).statusMessage, "Invalid contact payload");
  assert.equal(qualifyContactPayload({ ...valid, name: 12 }).statusMessage, "Invalid contact field");
  assert.equal(qualifyContactPayload({ ...valid, projectType: "crm" }).statusMessage, "Invalid project type");
  assert.equal(qualifyContactPayload({ ...valid, email: "pas-un-email" }).statusMessage, "Invalid email");
  assert.equal(qualifyContactPayload({ ...valid, message: "  " }).statusMessage, "Missing required fields");
});

test("accepts the existing categories and normalizes the four locales", () => {
  const fr = qualifyContactPayload(valid);
  assert.equal(fr.ok, true);
  assert.equal(fr.value.locale, "fr");
  assert.equal(fr.value.projectType, "platform");
  for (const locale of ["en", "es", "pt", "de"]) {
    const result = qualifyContactPayload({ ...valid, locale });
    assert.equal(result.value.locale, locale === "de" ? "fr" : locale);
  }
});

test("persists the qualified request before a notification failure", async () => {
  const calls = [];
  const qualified = qualifyContactPayload(valid);
  const stored = await storeContactMessage({
    async query(sql, params) {
      calls.push({ sql, params });
      return [{ affectedRows: 1 }];
    },
  }, qualified.value);
  assert.equal(stored.persisted, true);
  assert.match(calls[0].sql, /INSERT INTO contact_messages/);
  assert.equal(calls[0].params[0], "Amina");
  assert.equal(calls[0].params[7], "fr");

  const failed = await deliverContactNotification(async () => {
    throw new Error("smtp down");
  }, qualified.value, {});
  assert.equal(failed.notified, false);
  assert.equal(calls.length, 1);
});

test("the four locale documents name the existing commercial categories", () => {
  const expected = {
    fr: ["application métier", "intégration et automatisation"],
    en: ["business application", "integration and automation"],
    es: ["aplicación empresarial", "integración y automatización"],
    pt: ["aplicação de negócio", "integração e automação"],
  };
  for (const [locale, phrases] of Object.entries(expected)) {
    const document = JSON.parse(fs.readFileSync(path.join(root, "i18n", "locales", `${locale}.json`), "utf8"));
    const options = document.contact.form.fields.projectType.options;
    assert.match(options.platform, new RegExp(phrases[0], "i"));
    assert.match(options.data, new RegExp(phrases[1], "i"));
    for (const key of ["platform", "content", "data", "training", "other"]) {
      assert.equal(typeof options[key], "string");
    }
  }
});

test("the contact form ignores a second submit while the first is in flight", () => {
  const source = fs.readFileSync(path.join(root, "app", "pages", "contact", "index.vue"), "utf8");
  assert.match(source, /if \(submitting\.value\) return/);
});
