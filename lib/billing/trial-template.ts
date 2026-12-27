// Only interpolate a server-owned origin, Stripe test session ID and numeric OTP.
// No user-entered names, addresses or other markup belong in the HTML.
export function verificationEmail(origin: string, id: string, code: string) {
  if (!/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin) || !/^cs_test_[a-zA-Z0-9_]+$/.test(id) ||
      !/^\d{6,10}$/.test(code)) throw new Error("Invalid verification email parameters");
  const url = origin + "/trial?session_id=" + id;
  const assets = origin + "/brand/mail";
  const font = "Barlow,'Segoe UI','Helvetica Neue',Arial,sans-serif";
  // The header preserves the Montserrat Black artwork in clients without web fonts.
  // Keep the code, instructions and action as selectable text even with images off.
  return {
    subject: "Your RELIQ Home verification code",
    text: `Enter this code on the RELIQ setup page to verify your email.\n\n${code}\n\nReturn to RELIQ at ${url}\n\nYour 7-day free trial starts once you finish setting up your parent account. Never share this code. If you didn't request it, ignore this email.`,
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Verify your email | RELIQ Home</title>
    <style>
    @font-face{font-family:Barlow;font-style:normal;font-weight:400;src:url('${assets}/barlow-400.woff2') format('woff2')}
    @font-face{font-family:Barlow;font-style:normal;font-weight:700;src:url('${assets}/barlow-700.woff2') format('woff2')}
    @media(max-width:460px){.content{padding:24px 18px!important}.wrap{padding:16px 8px!important}.digits{font-size:26px!important;letter-spacing:3px!important}}
    </style>
    <!--[if mso]><style>td,p,a,div{font-family:Arial,sans-serif!important}</style><![endif]-->
    </head><body style="margin:0;background:#f1f4ed;color:#121314;font-family:${font}">
    <div style="display:none;max-height:0;overflow:hidden;mso-hide:all">Your one-time code for setting up RELIQ Home.</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" class="wrap" style="padding:32px 12px">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:white;border-radius:24px;overflow:hidden">
    <tr><td bgcolor="#121314" style="border-radius:24px 24px 0 0;border-bottom:5px solid #8ce600">
    <h1 style="margin:0;text-align:center;font:700 18px/2 ${font};color:white"><img alt="RELIQ Home — Verify your email" width="560" src="${assets}/verify.png" style="display:block;width:100%;height:auto;color:white;border-radius:24px 24px 0 0"></h1></td></tr>
    <tr><td class="content" style="padding:30px 34px;font:400 18px/1.45 ${font};color:#121314">
    <p style="margin:0 0 20px">Enter this one-time code on the RELIQ setup page to verify your email.</p>
    <div style="background:#effbdc;text-align:center;border-radius:16px;padding:18px 0">
    <div style="font:700 13px/18px ${font};letter-spacing:2px;color:#385f00">YOUR CODE</div>
    <div class="digits" dir="ltr" style="font:700 ${code.length > 8 ? 26 : 38}px/1.3 ${font};letter-spacing:5px;color:#121314">${code}</div></div>
    <div style="margin:24px 0;text-align:center"><a href="${url}" style="display:block;padding:14px 8px;background:#8ce600;color:#121314;border-radius:32px;border-bottom:4px solid #538900;font:700 19px/24px ${font};text-decoration:none">Return to RELIQ &nbsp;→</a></div>
    <p style="margin:0 0 22px;font-size:16px">Your <strong>7-day free trial</strong> starts once you finish setting up your parent account. Then you can add your children.</p>
    <p style="border-top:1px solid #e1e6db;padding-top:18px;margin:0;color:#525952;font-size:14px">Never share this code. If you didn’t request it, you can ignore this email.</p>
    </td></tr></table></td></tr></table></body></html>`,
  };
}
