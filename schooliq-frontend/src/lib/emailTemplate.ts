export interface OnboardingEmailPayload {
  schoolName: string;
  schoolCode: string;
  principalName: string;
  adminUsername: string;
  adminPasswordPreview: string;
  plan: string;
  enabledModules: string[];
  contactEmail: string;
  loginUrl?: string;
}

export function generateOnboardingHtmlEmail(data: OnboardingEmailPayload): string {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://schooliqcrm.anvayrobo.com"
  ).replace(/\/+$/, "");
  const portalUrl =
    data.loginUrl ||
    `${baseUrl}/portal/${encodeURIComponent(data.schoolCode)}`;

  const formattedModules = data.enabledModules
    .map((mod) => {
      const cleanName = mod
        .replace(/[-_]/g, " ")
        .replace(/\b\w/g, (l) => l.toUpperCase());
      return `<li style="padding: 6px 12px; background: #F1F5F9; border-radius: 6px; margin: 4px 6px 4px 0; display: inline-block; font-size: 12px; font-weight: 600; color: #1E293B; border: 1px solid #E2E8F0;">✓ ${cleanName}</li>`;
    })
    .join("");

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Official SchoolIQ ERP Credentials - ${data.schoolName}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F4F7FC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F4F7FC; padding: 40px 15px;">
    <tr>
      <td align="center">
        <!-- Main Email Container -->
        <table role="presentation" width="100%" style="max-width: 620px; background-color: #FFFFFF; border-radius: 18px; overflow: hidden; box-shadow: 0 10px 25px rgba(0, 0, 0, 0.06); border: 1px solid #E2E8F0;">
          
          <!-- Header Banner with Brand Gradient & Logo -->
          <tr>
            <td style="background: linear-gradient(135deg, #051336 0%, #081B4B 60%, #0A2A6E 100%); padding: 36px 30px; text-align: center; border-bottom: 3px solid #00D4B2;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center">
                    <!-- Brand Logo Pill -->
                    <div style="display: inline-block; padding: 8px 18px; background: rgba(255, 255, 255, 0.08); border-radius: 30px; border: 1px solid rgba(255, 255, 255, 0.15); margin-bottom: 12px;">
                      <span style="font-size: 18px; font-weight: 900; letter-spacing: 1.5px; color: #FFFFFF; font-family: 'Segoe UI', sans-serif;">
                        ANVAY<span style="color: #00D4B2;">ROBO</span>
                      </span>
                      <span style="display: inline-block; width: 4px; height: 4px; border-radius: 50%; background-color: #0084FF; margin: 0 8px; vertical-align: middle;"></span>
                      <span style="font-size: 13px; font-weight: 700; color: #94A3B8; letter-spacing: 0.5px;">
                        School<span style="color: #00D4B2;">IQ</span>
                      </span>
                    </div>
                    <h1 style="color: #FFFFFF; font-size: 20px; font-weight: 800; margin: 8px 0 4px 0; letter-spacing: -0.3px;">
                      School Workspace Provisioning Confirmation
                    </h1>
                    <p style="color: #94A3B8; font-size: 13px; margin: 0; font-weight: 500;">
                      Multi-Tenant AI School Operating System
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Welcome & Salutation -->
          <tr>
            <td style="padding: 32px 30px 10px 30px;">
              <p style="font-size: 15px; line-height: 24px; color: #334155; margin: 0 0 12px 0;">
                Dear <strong>${data.principalName || "Principal & Administrator"}</strong>,
              </p>
              <p style="font-size: 14px; line-height: 22px; color: #475569; margin: 0 0 20px 0;">
                We are delighted to welcome <strong>${data.schoolName}</strong> to the <strong>ANVAYROBO SchoolIQ</strong> ecosystem. Your institutional cloud tenant has been successfully provisioned on the <strong>${data.plan} Tier</strong> contract.
              </p>
            </td>
          </tr>

          <!-- Official Credentials Vault Card -->
          <tr>
            <td style="padding: 0 30px 24px 30px;">
              <table role="presentation" width="100%" style="background: linear-gradient(to bottom, #F8FAFC, #F1F5F9); border: 2px solid #CBD5E1; border-radius: 14px; padding: 22px 20px;">
                <tr>
                  <td>
                    <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.2px; color: #0284C7; margin-bottom: 14px;">
                      🔐 Official SchoolIQ Administrator Credentials
                    </div>
                    
                    <!-- School Tenant Code -->
                    <table role="presentation" width="100%" style="margin-bottom: 10px;">
                      <tr>
                        <td width="38%" style="font-size: 12px; color: #64748B; font-weight: 600;">School Tenant Code:</td>
                        <td style="font-size: 13px; font-family: 'Courier New', monospace; font-weight: 700; color: #0F172A; background: #FFFFFF; padding: 4px 10px; border-radius: 6px; border: 1px solid #E2E8F0; display: inline-block;">
                          ${data.schoolCode}
                        </td>
                      </tr>
                    </table>

                    <!-- Admin Login Identifier -->
                    <table role="presentation" width="100%" style="margin-bottom: 10px;">
                      <tr>
                        <td width="38%" style="font-size: 12px; color: #64748B; font-weight: 600;">Admin Login Username:</td>
                        <td style="font-size: 13px; font-weight: 700; color: #0F172A; background: #FFFFFF; padding: 4px 10px; border-radius: 6px; border: 1px solid #E2E8F0; display: inline-block;">
                          ${data.adminUsername}
                        </td>
                      </tr>
                    </table>

                    <!-- Temporary Password -->
                    <table role="presentation" width="100%" style="margin-bottom: 16px;">
                      <tr>
                        <td width="38%" style="font-size: 12px; color: #64748B; font-weight: 600;">Initial Secure Password:</td>
                        <td style="font-size: 14px; font-family: 'Courier New', monospace; font-weight: 800; color: #0284C7; background: #FFFFFF; padding: 4px 10px; border-radius: 6px; border: 1px solid #BAE6FD; display: inline-block;">
                          ${data.adminPasswordPreview}
                        </td>
                      </tr>
                    </table>

                    <!-- Dedicated Customized School Portal URL -->
                    <table role="presentation" width="100%" style="margin-bottom: 14px;">
                      <tr>
                        <td width="38%" style="font-size: 12px; color: #64748B; font-weight: 600;">Dedicated School URL:</td>
                        <td style="font-size: 12px; font-family: 'Courier New', monospace; font-weight: 700; color: #0284C7; word-break: break-all;">
                          <a href="${portalUrl}" style="color: #0284C7; text-decoration: none;">${portalUrl}</a>
                        </td>
                      </tr>
                    </table>

                    <!-- Action Button -->
                    <div style="text-align: center; margin-top: 18px;">
                      <a href="${portalUrl}" style="background: linear-gradient(135deg, #0284C7 0%, #0369A1 100%); color: #FFFFFF; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: 700; font-size: 13px; display: inline-block; box-shadow: 0 4px 12px rgba(2, 132, 199, 0.35);">
                        Open Customized School Login &rarr;
                      </a>
                    </div>
                    <p style="font-size: 11px; color: #64748B; text-align: center; margin: 10px 0 0 0;">
                      Bookmark and share this dedicated portal link with your Principal, Teachers, Accountants, and Campus Staff.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Allocated Modules Section -->
          <tr>
            <td style="padding: 0 30px 24px 30px;">
              <h3 style="font-size: 13px; font-weight: 800; color: #1E293B; text-transform: uppercase; letter-spacing: 0.5px; margin: 0 0 10px 0;">
                📦 Activated Modules for Your Campus (${data.enabledModules.length})
              </h3>
              <p style="font-size: 12px; color: #64748B; margin: 0 0 10px 0;">
                The following central ERP modules are fully activated and isolated for your institution:
              </p>
              <ul style="list-style: none; padding: 0; margin: 0;">
                ${formattedModules}
              </ul>
            </td>
          </tr>

          <!-- Important Security Notice -->
          <tr>
            <td style="padding: 0 30px 24px 30px;">
              <div style="background-color: #FEF3C7; border-left: 4px solid #F59E0B; padding: 12px 14px; border-radius: 6px;">
                <p style="font-size: 12px; color: #92400E; margin: 0; line-height: 18px;">
                  <strong>Security Best Practice:</strong> This is a temporary administrative password generated during institutional onboarding. Please update your password immediately after your first sign-in via <em>Settings &rarr; Account Security</em>.
                </p>
              </div>
            </td>
          </tr>

          <!-- Support & Helpdesk -->
          <tr>
            <td style="padding: 0 30px 30px 30px;">
              <div style="border-top: 1px solid #E2E8F0; padding-top: 20px;">
                <p style="font-size: 12.5px; color: #64748B; margin: 0 0 6px 0; line-height: 19px;">
                  Need assistance with campus hardware onboarding (Posiflow USB QR Scanner / Realtime Biometric Push) or student data import?
                </p>
                <p style="font-size: 12px; color: #0F172A; margin: 0; font-weight: 600;">
                  📧 Technical Support: <a href="mailto:support@anvayrobo.com" style="color: #0284C7; text-decoration: none;">support@anvayrobo.com</a> &nbsp;|&nbsp; 🌐 Helpdesk: <a href="https://schooliqcrm.anvayrobo.com" style="color: #0284C7; text-decoration: none;">schooliqcrm.anvayrobo.com</a>
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #051336; padding: 22px 30px; text-align: center; border-top: 1px solid rgba(255, 255, 255, 0.08);">
              <p style="font-size: 11px; color: #94A3B8; margin: 0 0 4px 0;">
                &copy; ${new Date().getFullYear()} AnvayRobo IT Solutions Private Limited. All rights reserved.
              </p>
              <p style="font-size: 10px; color: #64748B; margin: 0;">
                This is an automated institutional onboarding notification. Please do not reply directly to this email.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

