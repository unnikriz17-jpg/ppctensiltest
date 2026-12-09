// Local TensioPilot legacy bridge. Only the methods named in ExecuteCommand can write.
// Hualong's OpenLink documentation says connection puts displacement in hold/stop.
using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.Threading;
using System.Windows.Forms;

internal sealed class ControllerWindow : AxHost
{
    internal ControllerWindow() : base("{864350AF-52BB-4721-BE61-42E03B0C78D5}") { }
    internal object Ocx { get { return GetOcx(); } }
}

internal static class ControllerBridge
{
    private static readonly ConcurrentQueue<string> Commands = new ConcurrentQueue<string>();
    private static volatile bool stopRequested;

    private static void ReadCommands()
    {
        string line;
        while ((line = Console.ReadLine()) != null) Commands.Enqueue(line);
        stopRequested = true;
    }

    private static void Emit(string value)
    {
        Console.WriteLine(value);
        Console.Out.Flush();
    }

    private static void ExecuteCommand(dynamic controller, string line)
    {
        string[] fields = line.Split('\t');
        if (fields.Length == 1 && fields[0] == "QUIT")
        {
            stopRequested = true;
            return;
        }
        if (fields.Length < 3 || fields[0] != "CMD") return;
        string id = fields[1];
        string command = fields[2];
        try
        {
            if (!controller.GetLinkStatus()) throw new Exception("Controller is offline");
            switch (command)
            {
                case "halt":
                    if (fields.Length >= 4)
                    {
                        int haltChannel = int.Parse(fields[3], CultureInfo.InvariantCulture);
                        if (haltChannel < 0 || haltChannel > 9) throw new Exception("Invalid channel");
                        controller.Halt(haltChannel);
                    }
                    else
                    {
                        controller.Halt(0); // displacement control channel
                    }
                    break;
                case "servo_off":
                    controller.ServoOnOff(0);
                    break;
                case "servo_on":
                    controller.ServoOnOff(1);
                    break;
                case "tare":
                    if (fields.Length != 4) throw new Exception("Tare requires a channel");
                    int channel = int.Parse(fields[3], CultureInfo.InvariantCulture);
                    if (channel < 0 || channel > 9) throw new Exception("Invalid channel");
                    controller.SetTare(channel);
                    break;
                case "jog_up":
                case "jog_down":
                    if (fields.Length < 5) throw new Exception("Jog requires channel and speed");
                    int jogChannel = int.Parse(fields[3], CultureInfo.InvariantCulture);
                    if (jogChannel < 0 || jogChannel > 9) throw new Exception("Invalid channel");
                    double jogSpeed = double.Parse(fields[4], CultureInfo.InvariantCulture);
                    if (jogSpeed <= 0) throw new Exception("Speed must be positive");
                    int jogDirection = command == "jog_up" ? 0 : 1;
                    controller.Move1(jogChannel, jogSpeed, jogDirection);
                    break;
                case "move_to":
                    if (fields.Length < 7) throw new Exception("move_to requires control, speed, compare, dest, arrived");
                    int mtCtrl = int.Parse(fields[3], CultureInfo.InvariantCulture);
                    if (mtCtrl < 0 || mtCtrl > 9) throw new Exception("Invalid control channel");
                    double mtSpeed = double.Parse(fields[4], CultureInfo.InvariantCulture);
                    if (mtSpeed <= 0) throw new Exception("Speed must be positive");
                    int mtCmp = int.Parse(fields[5], CultureInfo.InvariantCulture);
                    if (mtCmp < 0 || mtCmp > 9) throw new Exception("Invalid compare channel");
                    double mtDest = double.Parse(fields[6], CultureInfo.InvariantCulture);
                    int mtArrived = fields.Length >= 8 ? int.Parse(fields[7], CultureInfo.InvariantCulture) : 2;
                    controller.Move3(mtCtrl, mtSpeed, mtCmp, mtDest, mtArrived);
                    break;
                default:
                    throw new Exception("Unsupported command");
            }
            Emit("ACK\t" + id + "\tOK\t" + command);
        }
        catch (Exception exc)
        {
            Emit("ACK\t" + id + "\tERROR\t" + exc.Message.Replace('\t', ' '));
        }
    }

    [STAThread]
    private static int Main(string[] args)
    {
        int port = args.Length > 0 ? int.Parse(args[0], CultureInfo.InvariantCulture) : 1;
        int baud = args.Length > 1 ? int.Parse(args[1], CultureInfo.InvariantCulture) : 115200;
        int interval = args.Length > 2 ? Math.Max(100, int.Parse(args[2], CultureInfo.InvariantCulture)) : 200;
        ControllerWindow host = null;
        Form form = null;
        dynamic controller = null;
        try
        {
            form = new Form();
            form.ShowInTaskbar = false;
            form.StartPosition = FormStartPosition.Manual;
            form.Location = new Point(-32000, -32000);
            form.Size = new Size(120, 90);
            host = new ControllerWindow();
            host.Size = new Size(80, 50);
            ((System.ComponentModel.ISupportInitialize)host).BeginInit();
            form.Controls.Add(host);
            ((System.ComponentModel.ISupportInitialize)host).EndInit();
            form.Show();
            Application.DoEvents();
            controller = host.Ocx;
            if (controller == null) throw new Exception("ActiveX control did not initialize");

            controller.OpenLink(port, baud);
            Stopwatch connectWatch = Stopwatch.StartNew();
            while (connectWatch.ElapsedMilliseconds < 10000)
            {
                Application.DoEvents();
                if (controller.GetLinkStatus()) break;
                Thread.Sleep(30);
            }
            if (!controller.GetLinkStatus()) throw new Exception("Controller did not answer on COM" + port);
            Emit("LINK\tCOM" + port + "\t" + baud);
            Emit("VERSION\t" + controller.GetControlVersion().ToString().Trim()
                + "\t" + controller.GetCTS_CPLD().ToString().Trim());

            Thread input = new Thread(ReadCommands);
            input.IsBackground = true;
            input.Start();
            Stopwatch sampleWatch = Stopwatch.StartNew();
            while (!stopRequested)
            {
                Application.DoEvents();
                string command;
                while (Commands.TryDequeue(out command)) ExecuteCommand(controller, command);
                if (!controller.GetLinkStatus()) throw new Exception("Controller link lost");
                if (sampleWatch.ElapsedMilliseconds >= interval)
                {
                    string[] values = new string[10];
                    for (int i = 0; i < values.Length; i++)
                    {
                        try
                        {
                            double value = Convert.ToDouble(controller.GetRealTimeData(i));
                            values[i] = value.ToString("R", CultureInfo.InvariantCulture);
                        }
                        catch { values[i] = "NaN"; }
                    }
                    bool servo = false;
                    try { servo = controller.GetServoStatus(); } catch { }
                    Emit("SAMPLE\t" + DateTime.Now.ToString("o", CultureInfo.InvariantCulture)
                        + "\t" + (servo ? "1" : "0") + "\t" + String.Join("\t", values));
                    sampleWatch.Restart();
                }
                Thread.Sleep(10);
            }
            return 0;
        }
        catch (Exception exc)
        {
            Console.Error.WriteLine("ERROR\t" + exc.Message);
            Console.Error.Flush();
            return 1;
        }
        finally
        {
            if (controller != null) try { controller.CloseLink(); } catch { }
            if (form != null) form.Close();
            if (host != null) host.Dispose();
            if (form != null) form.Dispose();
        }
    }
}
