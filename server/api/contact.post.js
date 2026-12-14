// server/api/contact.post.js
import { defineEventHandler, readBody, createError } from "h3";
import { useRuntimeConfig } from "#imports";
import { getDb } from "../utils/db";
import { sendContactEmail } from "../utils/mailer";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const body = await readBody(event);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid contact payload" });
  }

  function field(key) {
    const value = body[key];
    if (value == null) return "";
    if (typeof value !== "string") {
      throw createError({ statusCode: 400, statusMessage: "Invalid contact field" });
    }
    return value.trim();
  }

  const name = field("name");
  const email = field("email");
  const org = field("org");
  const projectType = field("projectType");
  const budget = field("budget");
  const timeline = field("timeline");
  const message = field("message");
  const requestedLocale = field("locale").toLowerCase().split("-")[0];
  const locale = ["fr", "en", "es", "pt"].includes(requestedLocale) ? requestedLocale : "fr";

  if (!["", "platform", "content", "data", "training", "other"].includes(projectType)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid project type" });
  }

  // Validation min (alignée sur le front)
  if (!name || !email || !message) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing required fields",
    });
  }

  const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  if (!emailPattern.test(email)) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid email",
    });
  }

  // 1) Insert dans la base
  const db = await getDb(event);
  await db.query(
    `
      INSERT INTO contact_messages
        (name, email, org, project_type, budget, timeline, message, locale, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `,
    [name, email, org, projectType, budget, timeline, message, locale]
  );

  // 2) Notification admin par email
  try {
    await sendContactEmail(
      { name, email, org, projectType, budget, timeline, message, locale },
      config
    );
  } catch (err) {
    console.error("[/api/contact] Error while sending contact email:", err);
    // on ne fait pas échouer la requête pour ça, l’insert DB est déjà fait
  }

  return { ok: true };
});
