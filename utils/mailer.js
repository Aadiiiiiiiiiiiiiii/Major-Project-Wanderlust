const nodemailer = require("nodemailer");

const FROM_NAME = "Wanderlust";
let transporter;

function isConfigured() {
    return Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);
}

function getTransporter() {
    if (!transporter) {
        transporter = nodemailer.createTransport({
            host: process.env.EMAIL_HOST || "smtp.gmail.com",
            port: Number(process.env.EMAIL_PORT || 465),
            secure: (process.env.EMAIL_PORT || "465") === "465",
            auth: {
                user: process.env.EMAIL_USER,
                // For Gmail this must be a 16-character App Password, not the account password.
                pass: process.env.EMAIL_PASS,
            },
        });
    }
    return transporter;
}

function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[c]);
}

function layout({ heading, intro, button, outro }) {
    const btn = button
        ? `<tr><td style="padding:8px 0 24px"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#0E5E6F;color:#ffffff;text-decoration:none;font-weight:600;padding:13px 26px;border-radius:999px;font-family:Arial,Helvetica,sans-serif;font-size:15px">${escapeHtml(button.label)}</a></td></tr>
           <tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#5b6b70;padding-bottom:20px">If the button doesn't work, paste this link into your browser:<br><a href="${escapeHtml(button.url)}" style="color:#0E5E6F;word-break:break-all">${escapeHtml(button.url)}</a></td></tr>`
        : "";
    return `<!doctype html><html><body style="margin:0;background:#F6F7F4;padding:32px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border:1px solid #DCE6E4;border-radius:20px;padding:36px" cellspacing="0" cellpadding="0">
<tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:20px;font-weight:700;color:#0E5E6F;padding-bottom:24px">Wanderlust</td></tr>
<tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:22px;font-weight:700;color:#14232B;padding-bottom:12px">${escapeHtml(heading)}</td></tr>
<tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#33454b;padding-bottom:20px">${intro}</td></tr>
${btn}
<tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#5b6b70;border-top:1px solid #DCE6E4;padding-top:18px">${outro}</td></tr>
</table></td></tr></table></body></html>`;
}

async function send({ to, subject, html, text }) {
    if (!isConfigured()) {
        // Development fallback: without SMTP credentials, print the email so flows stay testable.
        console.log(`\n[mailer] EMAIL_USER/EMAIL_PASS not set. Email to ${to} not sent.\nSubject: ${subject}\n${text}\n`);
        return { skipped: true };
    }
    return getTransporter().sendMail({
        from: `"${FROM_NAME}" <${process.env.EMAIL_USER}>`,
        to,
        subject,
        html,
        text,
    });
}

function sendPasswordReset({ to, accounts, minutes }) {
    const list = accounts
        .map((a) => `<p style="margin:0 0 6px"><strong>${escapeHtml(a.username)}</strong>: <a href="${escapeHtml(a.url)}" style="color:#0E5E6F">reset password</a></p>`)
        .join("");
    const single = accounts.length === 1;
    const html = layout({
        heading: "Reset your password",
        intro: single
            ? `Someone asked to reset the password for the Wanderlust account <strong>${escapeHtml(accounts[0].username)}</strong>. The link below works once and expires in ${minutes} minutes.`
            : `Someone asked to reset the password for the Wanderlust accounts linked to this email. Each link works once and expires in ${minutes} minutes.${list}`,
        button: single ? { url: accounts[0].url, label: "Choose a new password" } : null,
        outro: "If you didn't ask for this, you can ignore this email. Your password won't change.",
    });
    const text = `Reset your Wanderlust password (links expire in ${minutes} minutes):\n\n${accounts
        .map((a) => `${a.username}: ${a.url}`)
        .join("\n")}\n\nIf you didn't ask for this, ignore this email.`;
    return send({ to, subject: "Reset your Wanderlust password", html, text });
}

function sendSecurityNotice({ to, username, change }) {
    const html = layout({
        heading: `Your ${change} was changed`,
        intro: `The ${escapeHtml(change)} for the Wanderlust account <strong>${escapeHtml(username)}</strong> was changed on ${escapeHtml(new Date().toUTCString())}.`,
        outro: "If this was you, there's nothing else to do. If it wasn't, reset your password right away using the 'Forgot password' link on the login page.",
    });
    const text = `The ${change} for your Wanderlust account "${username}" was just changed. If this wasn't you, reset your password from the login page.`;
    return send({ to, subject: `Your Wanderlust ${change} was changed`, html, text });
}

module.exports = { isConfigured, sendPasswordReset, sendSecurityNotice };
