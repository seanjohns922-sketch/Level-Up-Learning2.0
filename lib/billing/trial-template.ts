// Only interpolate a server-owned origin, Stripe test session ID and numeric OTP.
// No user-entered names, addresses or other markup belong in the HTML.
export function verificationEmail(origin: string, id: string, code: string) {
  if (!/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin) || !/^cs_test_[a-zA-Z0-9_]+$/.test(id) ||
      !/^\d{6,10}$/.test(code)) throw new Error("Invalid verification email parameters");
  const url = origin + "/trial?session_id=" + id;
  return {
    subject: "Your RELIQ Home verification code",
    text: `Welcome to RELIQ Home! Enter this code on the setup page to verify your email.\n\n${code}\n\nReturn to setup at ${url}\n\nYour 7-day free trial starts when you finish setup. Never share this code. If you didn't request it, ignore this email.`,
    html: `<!doctype html><html lang="en"><body style="margin:0;background:#f2f5ef;color:#121314;font-family:Arial,sans-serif">
    <div style="display:none;max-height:0;overflow:hidden">Verify your email to set up your family account.</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:22px;overflow:hidden">
    <tr><td style="background:#121314;padding:26px 30px;border-bottom:5px solid #8ce600">
    <img alt="RELIQ" width="116" src="${origin}/brand/reliq-logo-on-dark.png" style="display:block;color:white;font-weight:bold"></td></tr>
    <tr><td style="padding:32px 28px">
    <div style="color:#487900;font-size:12px;letter-spacing:2px;font-weight:bold">RELIQ HOME</div>
    <h1 style="font-size:30px;line-height:1.1;margin:12px 0">Verify your email</h1>
    <p style="line-height:1.5">Enter this one-time code on the RELIQ setup page to continue.</p>
    <div style="text-align:center;font:bold 26px monospace;letter-spacing:3px;background:#effadf;border-radius:12px;padding:20px 0">${code}</div>
    <p style="line-height:1.5">Next, set up your parent account and add your children. Your 7-day free trial starts when you finish account setup.</p>
    <a href="${url}" style="display:inline-block;text-decoration:none;font-weight:bold;background:#8ce600;color:#121314;border-radius:30px;padding:15px 24px">Return to RELIQ →</a>
    <p style="border-top:1px solid #e4e7e1;margin:28px 0 0;padding-top:20px;color:#525952;font-size:14px;line-height:1.5">Never share this code. If you didn’t request it, you can ignore this email.</p>
    </td></tr></table></td></tr></table></body></html>`,
  };
}
