// server/api/contact.post.js
import { defineEventHandler, readBody, createError } from "h3";
import { useRuntimeConfig } from "#imports";
import { getDb } from "../utils/db";
import { sendContactEmail } from "../utils/mailer";
import { deliverContactNotification, qualifyContactPayload, storeContactMessage } from "../utils/contactQualification.js";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const qualified = qualifyContactPayload(await readBody(event));
  if (!qualified.ok) {
    throw createError({ statusCode: qualified.statusCode, statusMessage: qualified.statusMessage });
  }

  const db = await getDb(event);
  await storeContactMessage(db, qualified.value);
  await deliverContactNotification(sendContactEmail, qualified.value, config);

  return { ok: true };
});
