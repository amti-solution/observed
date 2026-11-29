# Sign-in and profile

## Sign in

Use your email and password, or an enabled Google or Microsoft sign-in option. If you do not have access, ask an administrator to create an account or assign permissions.

**Remember me** is off by default for email/password sign-in. Leave it off to use browser-session cookies, or turn it on to keep the sign-in for up to 30 days. The choice is retained through MFA verification and token refresh. Signing out or revoking the session ends it earlier. Browser session-restore settings can restore session cookies; sign out when you need to explicitly end access.

The first administrator is created during initial setup. Signing out does not reopen setup. For a forgotten local password, contact an administrator.

## Manage your profile

Open the account menu and choose **Profile** to update your name, change your password, manage linked sign-in methods, and review active sessions. Your email cannot be changed from this page.

Changing your password requires you to sign in again. Under **Active sessions**, remove a session you no longer use. Removing the current session signs you out immediately.

## Alert pop-ups

**Profile → Notifications → Alert pop-ups** controls pop-up messages for new firing and recovery alerts. It is enabled by default and saves automatically.

Turning it off keeps notifications in your inbox. It does not stop alerts, unread counts, other confirmation messages, or email delivery. Turning it back on shows future alert pop-ups without replaying older events.

## Google and Microsoft

These options appear only when enabled by an administrator. To link an existing account, sign in and open **Profile → Sign-in methods**, then choose **Link Google** or **Link Microsoft**. A matching email address alone does not link accounts automatically.

New accounts created through an enabled provider still need dashboard and alert permissions. Contact an administrator if sign-in succeeds but the expected resources are missing.

Administrators can find provider setup details in the [environment reference](../configuration/environment.md).


## Optional authenticator MFA

Open **Profile → Security → Set up authenticator** to add verification to email/password sign-ins. Confirm your current password, scan the QR code with Google Authenticator, Microsoft Authenticator, or another TOTP app, then enter its six-digit code. If scanning is unavailable, enter the setup key manually. Authenticator codes use six separate digit fields on sign-in and in Profile dialogs; you can type or paste the full code. Choose **Use a recovery code** in management dialogs when needed. Setup expires after ten minutes and does not enable MFA until the code is confirmed.

Save the ten recovery codes when they appear. You can copy or download them; they are shown only once. Each recovery code works once instead of an authenticator code. Keep them separate from your password and authenticator device.

After entering your password at sign-in, use your authenticator code or choose **Use a recovery code**. Verification expires after five minutes. A code that has already been used cannot be reused; wait for the next authenticator code if needed. If codes keep failing, check that your device uses automatic time. Starting another password sign-in replaces the previous pending verification.

**New recovery codes** replaces every old recovery code. **Turn off MFA** removes authenticator protection from email/password sign-ins. Both require your current password and an authenticator or unused recovery code. These changes sign out other sessions while keeping your current Profile session active.

After each successful email/password sign-in, accounts without authenticator MFA receive a short reminder toast with an **Open Profile** action. The reminder does not block access, does not repeat during page reloads or token refresh, and is independent of the alert pop-up preference. Provider sign-ins continue to use provider security.

MFA is always optional and controlled by the account owner. Administrators can see **Enabled** or **Not enabled** in the Users page's **MFA** column, but cannot force or toggle another user's MFA. Google/Microsoft sign-in continues to follow its provider's security, even when local MFA is enabled. Accounts without a local password use provider security and cannot enroll local MFA until a local password exists.

If you lose the authenticator and all recovery codes, there is no automatic MFA bypass. Keep your saved codes accessible and private. An administrator resetting your password does not turn off your MFA.
