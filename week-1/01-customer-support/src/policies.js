/**
 * Company policy is kept separate from user input and prompt logic so it can
 * be updated in one place without touching the rest of the application.
 */
export const COMPANY_POLICIES = Object.freeze([
  "Returns are accepted within seven days of delivery.",
  "Refunds take five to seven business days after approval.",
  "Damaged products are eligible for replacement after verification.",
  "Orders may be cancelled only before shipment.",
]);

/** Allowed tones and how each one should sound. Facts never change by tone. */
export const TONES = Object.freeze({
  professional:
    "Formal, courteous and concise. Clear business language, no slang.",
  friendly:
    "Warm, approachable and conversational while staying respectful and clear.",
  apologetic:
    "Sincerely apologetic and empathetic. Acknowledge the inconvenience early and take ownership of the experience, without admitting fault beyond the facts given.",
});

export const ALLOWED_TONES = Object.freeze(Object.keys(TONES));
