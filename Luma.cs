using System;
using System.IO;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Reflection;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly: AssemblyTitle("Luma PDF")]
[assembly: AssemblyCompany("Sult")]
[assembly: AssemblyCopyright("Created by Sult")]
[assembly: AssemblyProduct("Luma PDF")]
[assembly: AssemblyDescription("Offline PDF reader with numbered lines and inline notes by Sult")]
[assembly: AssemblyVersion("1.3.0.0")]
internal sealed class Luma : Form
{
    const string Home = "https://luma.example/";
    readonly WebView2 web = new WebView2();
    readonly string launch;
    Rectangle before;
    FormWindowState previous;
    bool focused;
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd,int attr,ref int value,int size);
    [STAThread] static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Luma(args));
    }
    Luma(string[] args)
    {
        Text = "Luma PDF by Sult";
        BackColor = Color.FromArgb(23,28,32);
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Dpi;
        AutoScaleDimensions = new SizeF(96,96);
        MinimumSize = new Size(640,475);
        Rectangle screen=Screen.FromPoint(Cursor.Position).WorkingArea;
        Size = new Size(Math.Min(screen.Width,1320),Math.Min(screen.Height,920));
        if (screen.Height<=940 || screen.Width<=1350)WindowState=FormWindowState.Maximized;
        if(args.Length>0) {
            try {
                string p=Path.GetFullPath(args[0]);
                if(string.Equals(Path.GetExtension(p),".pdf",StringComparison.OrdinalIgnoreCase) && File.Exists(p))launch=p;
            }catch(ArgumentException){}catch(NotSupportedException){}catch(IOException){}
        }
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = BackColor;
        Controls.Add(web);
        Shown+=Initialize;
#if SELFTEST
        ShowInTaskbar=false;
        Opacity=0;
#endif
    }
    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        int on=1;
        try { if(DwmSetWindowAttribute(Handle,20,ref on,4)!=0)DwmSetWindowAttribute(Handle,19,ref on,4); }
        catch(DllNotFoundException){}
    }
    async void Initialize(object sender,EventArgs args)
    {
        try {
            string root=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"reader");
            if(!File.Exists(Path.Combine(root,"index.html")))throw new FileNotFoundException("Extract the entire ZIP before starting Luma PDF. The reader folder must stay next to the program.");
            string data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LumaPDF","WebView");
#if SELFTEST
            data=Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,@"..\TestProfile"));
#endif
            CoreWebView2Environment env=await CoreWebView2Environment.CreateAsync(null,data,null);
            await web.EnsureCoreWebView2Async(env);
            CoreWebView2 w=web.CoreWebView2;
            w.Settings.AreDefaultContextMenusEnabled=false;
            w.Settings.AreBrowserAcceleratorKeysEnabled=false;
            w.Settings.IsZoomControlEnabled=false;
            w.Settings.IsPinchZoomEnabled=false;
            w.Settings.IsStatusBarEnabled=false;
            w.Settings.AreDevToolsEnabled=false;
            w.Settings.AreHostObjectsAllowed=false;
            w.Settings.IsPasswordAutosaveEnabled=false;
            w.Settings.IsGeneralAutofillEnabled=false;
            w.Settings.IsBuiltInErrorPageEnabled=false;
            w.SetVirtualHostNameToFolderMapping("luma.example",root,CoreWebView2HostResourceAccessKind.Deny);
            w.NavigationStarting+=(s,e)=>{if(e.Uri!=Home+"index.html"&&!e.Uri.StartsWith(Home+"index.html#",StringComparison.Ordinal))e.Cancel=true;};
            w.NewWindowRequested+=(s,e)=>{e.Handled=true;};
            w.DownloadStarting+=(s,e)=>{
                e.Cancel=true;
                var download=e.DownloadOperation;
                if(w.Source!=Home+"index.html" || !download.Uri.StartsWith("blob:"+Home,StringComparison.Ordinal)
                   || !String.Equals(download.MimeType,"application/pdf",StringComparison.OrdinalIgnoreCase))return;
                var deferral=e.GetDeferral();
                BeginInvoke((Action)(()=>{
                    try {
                        string target;
#if SELFTEST
                        target=Path.GetFullPath("../native-copy-"+Guid.NewGuid().ToString("N")+".pdf");
                        File.AppendAllText("../native.log"," "+Path.GetFileName(target));
#else
                        using(var picker=new SaveFileDialog()) {
                            picker.Title="Save PDF with notes as a new file";
                            picker.Filter="PDF document (*.pdf)|*.pdf";
                            picker.DefaultExt="pdf";
                            picker.RestoreDirectory=true;
                            picker.OverwritePrompt=false;
                            picker.FileName=Path.GetFileName(e.ResultFilePath);
                            while(true) {
                                if(picker.ShowDialog(this)!=DialogResult.OK)return;
                                target=picker.FileName;
                                if(target.EndsWith(".pdf",StringComparison.OrdinalIgnoreCase) && !File.Exists(target))break;
                                MessageBox.Show(this,"Choose a new PDF filename. Existing files are kept unchanged.","Save PDF with notes");
                            }
                        }
#endif
                        e.ResultFilePath=target;
                        download.StateChanged+=(sender2,evt)=>{
                            if(IsDisposed||Disposing)return;
                            if(download.State==CoreWebView2DownloadState.Completed)w.PostWebMessageAsString("pdfsaved");
                            if(download.State==CoreWebView2DownloadState.Interrupted)w.PostWebMessageAsString("pdferror");
                        };
                        e.Handled=true;
                        e.Cancel=false;
                    } catch(Exception){e.Cancel=true;w.PostWebMessageAsString("pdferror");}
                    finally{deferral.Complete();}
                }));
            };
            w.PermissionRequested+=(s,e)=>{e.State=CoreWebView2PermissionState.Deny;};
            w.DocumentTitleChanged+=(s,e)=>{Text=w.DocumentTitle;};
            bool started=false;
            w.WebMessageReceived+=async(s,e)=>{
                if(e.Source!=Home+"index.html")return;
                var message=e.TryGetWebMessageAsString();
                if(message=="ready" && !started) {
                    started=true;
                    if(launch==null){w.PostWebMessageAsString("sample");return;}
                    try {
                        using(var file=new FileStream(launch,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete,81920,true))
                        using(var buffer=env.CreateSharedBuffer((ulong)file.Length)) {
                            using(var target=buffer.OpenStream())await file.CopyToAsync(target);
                            if(IsDisposed||Disposing)return;
                            string meta="{\"file\":\""+Uri.EscapeDataString(Path.GetFileName(launch))+"\"}";
                            w.PostSharedBufferToScript(buffer,CoreWebView2SharedBufferAccess.ReadOnly,meta);
                        }
                    }
#if SELFTEST
                    catch(Exception ex) {
                        File.WriteAllText("../open-error.log",ex.ToString());
#else
                    catch(Exception) {
#endif
                        if(!IsDisposed && !Disposing)w.PostWebMessageAsString("unreadable");
                    }
                }
                else if(message=="focus" || message=="restore")FocusMode(message=="focus");
                else if(message.StartsWith("copy:",StringComparison.Ordinal)) {
                    try {
                        Clipboard.SetText(message.Substring(5),TextDataFormat.UnicodeText);
                        w.PostWebMessageAsString("copied");
                    } catch(Exception) { w.PostWebMessageAsString("copyfail"); }
                }
                else if(message.StartsWith("export:",StringComparison.Ordinal)) {
                    try {
                        int split=message.IndexOf('\n');
                        string name=Path.GetFileName(message.Substring(7,split-7));
                        using(var picker=new SaveFileDialog()) {
                            picker.Title="Save reading notes";
                            picker.Filter="Markdown notes (*.md)|*.md";
                            picker.FileName=name;
                            picker.DefaultExt="md";
                            picker.AddExtension=true;
                            picker.OverwritePrompt=true;
                            picker.RestoreDirectory=true;
                            if(picker.ShowDialog(this)!=DialogResult.OK)return;
                            if(!String.Equals(Path.GetExtension(picker.FileName),".md",StringComparison.OrdinalIgnoreCase)){
                                w.PostWebMessageAsString("savefail");return;
                            }
                            File.WriteAllText(picker.FileName,message.Substring(split+1),new System.Text.UTF8Encoding(false));
                            w.PostWebMessageAsString("saved");
                        }
                    } catch(Exception){w.PostWebMessageAsString("savefail");}
                }
            };
            w.Navigate(Home+"index.html");
            web.Focus();
#if SELFTEST
            await CheckWindow(w);
#endif
        } catch(Exception ex) {
#if SELFTEST
            File.WriteAllText("../native.log",ex.ToString());
#else
            MessageBox.Show(this,ex.Message+"\n\nCheck that the entire folder was extracted and Microsoft Edge WebView2 Runtime is installed.","Luma PDF",MessageBoxButtons.OK,MessageBoxIcon.Error);
#endif
            Close();
        }
    }
    void FocusMode(bool enter)
    {
        if(enter==focused)return;
        focused=enter;
        if(enter) {
            previous=WindowState;before=previous==FormWindowState.Normal?Bounds:RestoreBounds;
            Rectangle screen=Screen.FromControl(this).Bounds;
            WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;Bounds=screen;
        }else {
            FormBorderStyle=FormBorderStyle.Sizable;Bounds=before;WindowState=previous;
        }
    }
#if SELFTEST
    async Task CheckWindow(CoreWebView2 w)
    {
        string log="";
        for(int i=0;i<80;i++) {
            await Task.Delay(320);
            log=await w.ExecuteScriptAsync("JSON.stringify([document.title,document.querySelectorAll('.page[data-loaded] canvas').length,document.getElementById('count')?.textContent, document.getElementById('loading')?.hidden, document.getElementById('message')?.textContent])");
            if(log.Contains("true") && log.Contains("/ 2") && (launch==null || log.Contains(Path.GetFileName(launch))))break;
        }
        File.WriteAllText("../native.log",log);
        await Task.Delay(800);
        using(var outFile=File.Create("../native.png")) await w.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,outFile);
        await w.ExecuteScriptAsync("document.getElementById('mode4').click(); document.getElementById('fit').click(); document.getElementById('next').click();");
        await Task.Delay(1100);
        using(var outFile=File.Create("../native-night.png")) await w.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,outFile);
        await w.ExecuteScriptAsync("document.querySelector('.page[data-page-number=\"2\"] .lineNo[data-line=\"16\"]')?.click();");
        await Task.Delay(250);
        File.AppendAllText("../native.log",await w.ExecuteScriptAsync("JSON.stringify([document.getElementById('notePage').textContent, document.getElementById('noteEditor').hidden, document.getElementById('page').value,document.querySelector('.mode[aria-pressed=true]').id, document.querySelectorAll('.textLayer span').length])"));
        await w.ExecuteScriptAsync("const b=document.getElementById('noteBody'); b.value='Native test note'; b.dispatchEvent(new Event('input')); document.getElementById('saveNote').click(); document.getElementById('savePdf').click();");
        await Task.Delay(3500);
        File.AppendAllText("../native.log",await w.ExecuteScriptAsync("document.getElementById('message').textContent"));
        Close();
    }
#endif
}
