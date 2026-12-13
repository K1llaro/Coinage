using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed class CenturoWindow : Form
{
    private const int WM_NCHITTEST = 0x84;
    private const int WM_NCLBUTTONDOWN = 0xA1;
    private const int HTCLIENT = 1;
    private const int HTCAPTION = 2;
    private const int HTLEFT = 10;
    private const int HTRIGHT = 11;
    private const int HTTOP = 12;
    private const int HTTOPLEFT = 13;
    private const int HTTOPRIGHT = 14;
    private const int HTBOTTOM = 15;
    private const int HTBOTTOMLEFT = 16;
    private const int HTBOTTOMRIGHT = 17;
    private const int TitleBarHeight = 38;
    private const int ResizeEdge = 6;

    private static readonly Color WindowColor = Color.FromArgb(8, 8, 10);
    private static readonly Color TitleBarColor = Color.FromArgb(9, 9, 11);
    private static readonly Color TextColor = Color.FromArgb(242, 239, 232);
    private static readonly Color ControlColor = Color.FromArgb(180, 174, 164);
    private static readonly Color GoldColor = Color.FromArgb(212, 175, 55);

    private readonly string appUrl;
    private readonly WebView2 webView;
    private readonly Label loading;
    private readonly Panel titleBar;
    private readonly Label titleLabel;
    private readonly PictureBox iconBox;
    private readonly Button minimizeButton;
    private readonly Button maximizeButton;
    private readonly Button closeButton;
    private string pendingUrl;
    private bool initializing;
    private bool initialized;
    private bool firstPageLoaded;

    [DllImport("user32.dll")]
    private static extern bool ReleaseCapture();

    [DllImport("user32.dll")]
    private static extern IntPtr SendMessage(IntPtr window, int message, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr window);

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(
        IntPtr window,
        int attribute,
        ref int value,
        int valueSize);

    public CenturoWindow(string url)
    {
        appUrl = url;
        pendingUrl = appUrl + "/";

        Text = "Centuro";
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.None;
        MaximizeBox = true;
        MinimizeBox = true;
        ShowInTaskbar = true;
        BackColor = WindowColor;
        Padding = new Padding(5);
        DoubleBuffered = true;

        Rectangle area = Screen.PrimaryScreen.WorkingArea;
        int width = Math.Min(1280, Math.Max(940, area.Width - 80));
        int height = Math.Min(900, Math.Max(640, area.Height - 80));
        ClientSize = new Size(width, height);
        MinimumSize = new Size(940, 620);

        TableLayoutPanel layout = new TableLayoutPanel();
        layout.Dock = DockStyle.Fill;
        layout.Margin = new Padding(0);
        layout.Padding = new Padding(0);
        layout.ColumnCount = 1;
        layout.RowCount = 2;
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, TitleBarHeight));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        layout.BackColor = WindowColor;
        Controls.Add(layout);

        titleBar = new Panel();
        titleBar.Dock = DockStyle.Fill;
        titleBar.Margin = new Padding(0);
        titleBar.BackColor = TitleBarColor;
        titleBar.Resize += delegate { PositionWindowButtons(); };

        Panel accent = new Panel();
        accent.Dock = DockStyle.Bottom;
        accent.Height = 1;
        accent.BackColor = Color.FromArgb(42, 35, 20);
        titleBar.Controls.Add(accent);

        iconBox = new PictureBox();
        iconBox.Location = new Point(12, 8);
        iconBox.Size = new Size(21, 21);
        iconBox.SizeMode = PictureBoxSizeMode.Zoom;
        iconBox.BackColor = TitleBarColor;
        iconBox.TabStop = false;
        titleBar.Controls.Add(iconBox);
        LoadWindowIcon();

        titleLabel = new Label();
        titleLabel.AutoSize = true;
        titleLabel.Location = new Point(42, 9);
        titleLabel.Text = "Centuro";
        titleLabel.Font = new Font(
            "Segoe UI Semibold",
            10.5F,
            FontStyle.Regular,
            GraphicsUnit.Point);
        titleLabel.ForeColor = TextColor;
        titleLabel.BackColor = Color.Transparent;
        titleBar.Controls.Add(titleLabel);

        minimizeButton = CreateWindowButton("\uE921", "Minimize");
        minimizeButton.Click += delegate { WindowState = FormWindowState.Minimized; };
        titleBar.Controls.Add(minimizeButton);

        maximizeButton = CreateWindowButton("\uE922", "Maximize");
        maximizeButton.Click += delegate { ToggleMaximize(); };
        titleBar.Controls.Add(maximizeButton);

        closeButton = CreateWindowButton("\uE8BB", "Close");
        closeButton.FlatAppearance.MouseOverBackColor = Color.FromArgb(190, 42, 30);
        closeButton.FlatAppearance.MouseDownBackColor = Color.FromArgb(154, 31, 22);
        closeButton.MouseEnter += delegate { closeButton.ForeColor = Color.White; };
        closeButton.MouseLeave += delegate { closeButton.ForeColor = ControlColor; };
        closeButton.Click += delegate { Close(); };
        titleBar.Controls.Add(closeButton);

        MouseEventHandler dragHandler = TitleBar_MouseDown;
        titleBar.MouseDown += dragHandler;
        iconBox.MouseDown += dragHandler;
        titleLabel.MouseDown += dragHandler;

        Panel content = new Panel();
        content.Dock = DockStyle.Fill;
        content.Margin = new Padding(0);
        content.BackColor = WindowColor;

        webView = new WebView2();
        webView.Dock = DockStyle.Fill;
        webView.Visible = false;
        try
        {
            webView.DefaultBackgroundColor = WindowColor;
        }
        catch
        {
        }
        content.Controls.Add(webView);

        loading = new Label();
        loading.Dock = DockStyle.Fill;
        loading.Text = "Starting Centuro...";
        loading.TextAlign = ContentAlignment.MiddleCenter;
        loading.ForeColor = GoldColor;
        loading.BackColor = WindowColor;
        loading.Font = new Font("Segoe UI", 14F, FontStyle.Regular, GraphicsUnit.Point);
        content.Controls.Add(loading);
        loading.BringToFront();

        layout.Controls.Add(titleBar, 0, 0);
        layout.Controls.Add(content, 0, 1);

        Shown += CenturoWindow_Shown;
    }

    public void ShowWindow()
    {
        if (!Visible)
        {
            Show();
        }

        if (WindowState == FormWindowState.Minimized)
        {
            WindowState = FormWindowState.Normal;
        }

        Activate();
        BringToFront();
        SetForegroundWindow(Handle);
    }

    public void OpenPath(string path)
    {
        pendingUrl = BuildUrl(path);
        ShowWindow();

        if (initialized && webView.CoreWebView2 != null)
        {
            webView.CoreWebView2.Navigate(pendingUrl);
            pendingUrl = appUrl + "/";
        }
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        int rounded = 2;
        DwmSetWindowAttribute(Handle, 33, ref rounded, sizeof(int));
        int dark = 1;
        DwmSetWindowAttribute(Handle, 20, ref dark, sizeof(int));
        MaximizedBounds = Screen.FromControl(this).WorkingArea;
    }

    protected override CreateParams CreateParams
    {
        get
        {
            CreateParams parameters = base.CreateParams;
            parameters.ClassStyle |= 0x20000;
            return parameters;
        }
    }

    protected override void OnResize(EventArgs e)
    {
        base.OnResize(e);
        PositionWindowButtons();
        UpdateMaximizeGlyph();
    }

    protected override void WndProc(ref Message message)
    {
        if (message.Msg == WM_NCHITTEST && WindowState == FormWindowState.Normal)
        {
            base.WndProc(ref message);
            if ((int)message.Result == HTCLIENT)
            {
                int screenX = (short)(long)message.LParam;
                int screenY = (short)((long)message.LParam >> 16);
                Point point = PointToClient(new Point(screenX, screenY));
                int hit = HitTestEdge(point);
                if (hit != 0)
                {
                    message.Result = (IntPtr)hit;
                }
            }
            return;
        }

        base.WndProc(ref message);
    }

    private sealed class WindowButton : Button
    {
        // WinForms draws a dotted focus rectangle on a button after a mouse
        // click. Clicking elsewhere in the window can leave that cue behind,
        // which looks like a stuck highlight on the title bar.
        protected override bool ShowFocusCues
        {
            get { return false; }
        }
    }

    private static Button CreateWindowButton(string glyph, string accessibleName)
    {
        Button button = new WindowButton();
        button.Text = glyph;
        button.AccessibleName = accessibleName;
        button.FlatStyle = FlatStyle.Flat;
        button.FlatAppearance.BorderSize = 0;
        button.FlatAppearance.MouseOverBackColor = Color.FromArgb(28, 28, 32);
        button.FlatAppearance.MouseDownBackColor = Color.FromArgb(42, 42, 48);
        button.BackColor = TitleBarColor;
        button.ForeColor = ControlColor;
        button.Font = new Font(
            "Segoe MDL2 Assets",
            9.5F,
            FontStyle.Regular,
            GraphicsUnit.Point);
        button.Size = new Size(46, TitleBarHeight);
        button.TabStop = false;
        button.UseVisualStyleBackColor = false;
        button.MouseEnter += delegate { button.ForeColor = TextColor; };
        button.MouseLeave += delegate { button.ForeColor = ControlColor; };
        return button;
    }

    private void LoadWindowIcon()
    {
        string iconPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Centuro.ico");
        try
        {
            if (File.Exists(iconPath))
            {
                Icon = new Icon(iconPath);
                using (Icon titleIcon = new Icon(iconPath, 32, 32))
                {
                    iconBox.Image = titleIcon.ToBitmap();
                }
            }
            else
            {
                Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                if (Icon != null)
                {
                    iconBox.Image = Icon.ToBitmap();
                }
            }
        }
        catch
        {
            try
            {
                Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                if (Icon != null)
                {
                    iconBox.Image = Icon.ToBitmap();
                }
            }
            catch
            {
            }
        }
    }

    private void PositionWindowButtons()
    {
        if (titleBar == null || closeButton == null)
        {
            return;
        }

        int right = titleBar.ClientSize.Width;
        closeButton.Location = new Point(right - closeButton.Width, 0);
        maximizeButton.Location = new Point(
            right - closeButton.Width - maximizeButton.Width,
            0);
        minimizeButton.Location = new Point(
            right - closeButton.Width - maximizeButton.Width - minimizeButton.Width,
            0);
    }

    private int HitTestEdge(Point point)
    {
        bool left = point.X >= 0 && point.X < ResizeEdge;
        bool right = point.X <= ClientSize.Width && point.X > ClientSize.Width - ResizeEdge;
        bool top = point.Y >= 0 && point.Y < ResizeEdge;
        bool bottom = point.Y <= ClientSize.Height && point.Y > ClientSize.Height - ResizeEdge;

        if (top && left)
        {
            return HTTOPLEFT;
        }
        if (top && right)
        {
            return HTTOPRIGHT;
        }
        if (bottom && left)
        {
            return HTBOTTOMLEFT;
        }
        if (bottom && right)
        {
            return HTBOTTOMRIGHT;
        }
        if (left)
        {
            return HTLEFT;
        }
        if (right)
        {
            return HTRIGHT;
        }
        if (top)
        {
            return HTTOP;
        }
        if (bottom)
        {
            return HTBOTTOM;
        }
        return 0;
    }

    private void TitleBar_MouseDown(object sender, MouseEventArgs e)
    {
        if (e.Button != MouseButtons.Left)
        {
            return;
        }

        ReleaseCapture();
        SendMessage(Handle, WM_NCLBUTTONDOWN, (IntPtr)HTCAPTION, IntPtr.Zero);
    }

    private void ToggleMaximize()
    {
        if (WindowState == FormWindowState.Maximized)
        {
            WindowState = FormWindowState.Normal;
        }
        else
        {
            MaximizedBounds = Screen.FromControl(this).WorkingArea;
            WindowState = FormWindowState.Maximized;
        }
        UpdateMaximizeGlyph();
    }

    private void UpdateMaximizeGlyph()
    {
        if (maximizeButton == null)
        {
            return;
        }

        maximizeButton.Text = WindowState == FormWindowState.Maximized
            ? "\uE923"
            : "\uE922";
        maximizeButton.AccessibleName = WindowState == FormWindowState.Maximized
            ? "Restore"
            : "Maximize";
    }

    private async void CenturoWindow_Shown(object sender, EventArgs e)
    {
        if (initializing || initialized)
        {
            return;
        }

        initializing = true;
        try
        {
            string userDataFolder = Path.Combine(Program.DataRoot, "webview2");
            Directory.CreateDirectory(userDataFolder);

            CoreWebView2Environment environment = await CoreWebView2Environment.CreateAsync(
                null,
                userDataFolder,
                null);

            if (IsDisposed)
            {
                return;
            }

            await webView.EnsureCoreWebView2Async(environment);

            if (IsDisposed)
            {
                return;
            }

            CoreWebView2 core = webView.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.NewWindowRequested += Core_NewWindowRequested;
            core.NavigationCompleted += Core_NavigationCompleted;

            initialized = true;
            webView.Visible = true;
            core.Navigate(pendingUrl);
            pendingUrl = appUrl + "/";
        }
        catch (Exception ex)
        {
            if (!IsDisposed)
            {
                ShowFailure(ex);
            }
        }
        finally
        {
            initializing = false;
        }
    }

    private void Core_NavigationCompleted(
        object sender,
        CoreWebView2NavigationCompletedEventArgs e)
    {
        if (IsDisposed)
        {
            return;
        }

        if (e.IsSuccess)
        {
            firstPageLoaded = true;
            loading.Visible = false;
            webView.Visible = true;
        }
        else if (!firstPageLoaded)
        {
            loading.Text =
                "Centuro could not load.\n\nOpen " + appUrl + " in your browser.";
            loading.Visible = true;
            webView.Visible = false;
        }
    }

    private void Core_NewWindowRequested(
        object sender,
        CoreWebView2NewWindowRequestedEventArgs e)
    {
        string uri = e.Uri ?? "";

        // Keep the Enable Banking sign-in link in the normal browser, but let
        // the bank's authentication popup open as a real WebView2 window.
        // Opening that popup externally breaks window.opener, so the bank page
        // reports a blocked popup and cannot finish the authorisation.
        if (uri.StartsWith(
            "https://enablebanking.com/sign-in",
            StringComparison.OrdinalIgnoreCase))
        {
            e.Handled = true;
            try
            {
                Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true });
            }
            catch
            {
            }
        }
    }

    private void ShowFailure(Exception ex)
    {
        webView.Visible = false;
        loading.Visible = true;
        loading.Text =
            "Centuro could not open its window.\n\n" +
            ex.Message +
            "\n\nYou can open " +
            appUrl +
            " in your browser.";
    }

    private string BuildUrl(string path)
    {
        if (String.IsNullOrEmpty(path))
        {
            return appUrl + "/";
        }

        if (path[0] != '/')
        {
            path = "/" + path;
        }

        return appUrl + path;
    }
}
