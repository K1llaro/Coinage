CENTURO — Windows local app
===========================

1. Unzip this folder somewhere permanent, for example:
   C:\Users\YOURNAME\Centuro

   This Windows build is for this computer only. It listens on 127.0.0.1 and
   does not open from a phone or another computer.

2. Double-click Centuro.exe.

   The first time, Windows may show a SmartScreen warning because the app is
   not signed with a paid code-signing certificate. Click "More info" and
   "Run anyway" only if you downloaded this from a source you trust.

   Centuro starts a private server on this computer and opens:
   http://127.0.0.1:3210

   It opens in its own Centuro window with a custom black title bar,
   window controls and taskbar icon. The first start can take a few seconds.

   The window uses the Microsoft Edge WebView2 runtime that is included with
   current Windows 10 and Windows 11 installations.

3. First run: follow the Setup screen.
   You need an existing bank account and a free Enable Banking developer
   account. Centuro does not create a bank account or a Centuro cloud account.
   - Sign in to Enable Banking and create a Production application in
     Restricted mode.
   - Add this callback URL exactly:
     https://localhost:3443/api/bank/callback
   - Download the .pem key and upload it in Centuro.
   - Link your existing bank account in Enable Banking, then connect the
     same bank in Centuro.
   - Create a Gemini API key in Google AI Studio. A Free Tier key is allowed;
     Google may use Free Tier prompts to improve Google products. Centuro does
     not require billing. Paste the key in the final Setup step. Centuro will not
     open without it.

   Enable Banking Production rejects plain http:// callbacks. Centuro serves
   this one address over a local HTTPS listener on port 3443. On first run it
   creates a certificate for localhost and trusts it for your Windows user.
   Only /api/bank/callback is exposed; nothing is published to the internet.

4. After setup, just double-click the Centuro desktop shortcut. The app opens
   in its Centuro window. A small Centuro icon stays in the system tray while
   the app is running. Right-click it to open Centuro, Bank setup, the data
   folder, the server log or the quick guide. Choose Exit to stop the server.

YOUR DATA
---------
Everything stays on this computer:

  %LOCALAPPDATA%\Centuro\data

That folder contains the Enable Banking private key, the Gemini API key, the
bank consent and the cached transactions. Back it up securely while Centuro is
closed, and do not email it or upload it.

Gemini receives only merchant, cleaned description, date and amount for AI
categorisation, plus the selected month's context for chat. It never receives
your IBAN, account holder name, account ID or bank credentials. Requests go
directly from this PC to Google; there is no Centuro cloud relay.

There is no Centuro account, no cloud sync and no shared server. Each person
who uses Centuro runs their own copy and connects their own bank account.

TROUBLESHOOTING
---------------
- App window does not open: open http://127.0.0.1:3210 manually. If Edge is
  unavailable, Centuro uses your default browser.
- Shortcut is missing or points to an old folder: run Centuro.exe once from
  the new folder; it repairs the desktop shortcut automatically.
- Port 3210 is already in use: close the other program and start Centuro again.
- Port 3443 is already in use: close the other program and start Centuro again.
- Enable Banking says "uses unsupported scheme": use
  https://localhost:3443/api/bank/callback, not http://127.0.0.1:3210/.
- The app does not start: right-click the tray icon and choose View server log,
  or open %LOCALAPPDATA%\Centuro\logs\server.log
- To stop the background server: right-click the Centuro tray icon → Exit.

REQUIREMENTS
------------
Windows 10 or Windows 11, 64-bit, with the Microsoft Edge WebView2 runtime
(included with current Windows and Edge installations). No Node.js, Python,
Docker or developer tools need to be installed. The package includes the
Node.js runtime.

Node.js is distributed under the MIT license:
https://github.com/nodejs/node/blob/main/LICENSE
