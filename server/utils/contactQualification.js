export const CONTACT_LOCALES = ["fr", "en", "es", "pt"];
export const CONTACT_PROJECT_TYPES = ["", "platform", "content", "data", "training", "other"];

function readField(body, key) {
  const value = body[key];
  if (value == null) return "";
  if (typeof value !== "string") {
    return { error: { ok: false, statusCode: 400, statusMessage: "Invalid contact field" } };
  }
  return value.trim();
}

export function qualifyContactPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, statusCode: 400, statusMessage: "Invalid contact payload" };
  }

  const values = {};
  for (const key of ["name", "email", "org", "projectType", "budget", "timeline", "message", "locale"]) {
    const read = readField(body, key);
    if (read && typeof read === "object" && read.error) return read.error;
    values[key] = read;
  }

  const requestedLocale = values.locale.toLowerCase().split("-")[0];
  const locale = CONTACT_LOCALES.includes(requestedLocale) ? requestedLocale : "fr";
  if (!CONTACT_PROJECT_TYPES.includes(values.projectType)) {
    return { ok: false, statusCode: 400, statusMessage: "Invalid project type" };
  }
  if (!values.name || !values.email || !values.message) {
    return { ok: false, statusCode: 400, statusMessage: "Missing required fields" };
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)) {
    return { ok: false, statusCode: 400, statusMessage: "Invalid email" };
  }

  return {
    ok: true,
    value: {
      name: values.name,
      email: values.email,
      org: values.org,
      projectType: values.projectType,
      budget: values.budget,
      timeline: values.timeline,
      message: values.message,
      locale,
    },
  };
}

export async function storeContactMessage(db, value) {
  await db.query(
    `
      INSERT INTO contact_messages
        (name, email, org, project_type, budget, timeline, message, locale, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `,
    [value.name, value.email, value.org, value.projectType, value.budget, value.timeline, value.message, value.locale],
  );
  return { persisted: true };
}

export async function deliverContactNotification(send, value, config) {
  try {
    await send(value, config);
    return { notified: true };
  } catch (err) {
    console.error("[/api/contact] Error while sending contact email:", err);
    return { notified: false };
  }
}
