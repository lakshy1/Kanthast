import mailSender from "../utils/mailSender.js";
import { textField } from "../utils/textInput.js";
import { contactMessageTemplate, contactAutoReplyTemplate } from "../mail/templates/contactMessage.js";

export const submitContact = async (req, res) => {
  try {
    const name = textField(req.body?.name);
    const email = textField(req.body?.email);
    const subject = textField(req.body?.subject);
    const message = textField(req.body?.message);

    if (!name || !email || !message) {
      return res.status(400).json({ success: false, message: "Name, email and message are required." });
    }
    // One plain address only: this address receives an automatic reply.
    if (email.length > 254 || !/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/.test(email)) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address." });
    }
    if (name.length > 100 || subject.length > 200 || message.length > 5000) {
      return res.status(400).json({ success: false, message: "Please shorten your message (up to 5,000 characters)." });
    }

    const supportEmail = process.env.MAIL_FROM || process.env.MAIL_USER;
    if (!supportEmail) {
      return res.status(500).json({ success: false, message: "Server mail configuration missing." });
    }

    // Send message to support inbox
    await mailSender(
      supportEmail,
      `Contact Form: ${subject || "New message"} — from ${name}`,
      contactMessageTemplate(name, email, subject, message)
    );

    // Send auto-reply to sender (best-effort — don't fail the request if it errors)
    try {
      await mailSender(email, "We received your message — Kanthast", contactAutoReplyTemplate());
    } catch {
      // ignore auto-reply failure
    }

    return res.status(200).json({ success: true, message: "Message sent successfully." });
  } catch (err) {
    console.error("Contact form error:", err.message);
    return res.status(500).json({ success: false, message: "Failed to send message. Please try again." });
  }
};
