using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

// Helper: controls the mouse and watches the active window.
//   stdin:  m dx dy        - move the cursor
//           b L|R|M 1|0    - press/release a mouse button
//   stdout: fg <name.exe>   - when the active window changes
static class MouseHelper
{
    [DllImport("user32.dll")] static extern void mouse_event(uint f, int dx, int dy, int data, UIntPtr extra);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    const uint MOVE = 1, LD = 2, LU = 4, RD = 8, RU = 0x10, MD = 0x20, MU = 0x40;

    static void Main()
    {
        var t = new Thread(WatchForeground) { IsBackground = true };
        t.Start();
        string line;
        while ((line = Console.In.ReadLine()) != null)
        {
            var p = line.Split(' ');
            try
            {
                if (p[0] == "m") mouse_event(MOVE, int.Parse(p[1]), int.Parse(p[2]), 0, UIntPtr.Zero);
                else if (p[0] == "b")
                {
                    bool down = p[2] == "1";
                    uint f = p[1] == "L" ? (down ? LD : LU) : p[1] == "R" ? (down ? RD : RU) : (down ? MD : MU);
                    mouse_event(f, 0, 0, 0, UIntPtr.Zero);
                }
            }
            catch { }
        }
    }

    static void WatchForeground()
    {
        string last = null;
        while (true)
        {
            string name = "";
            try
            {
                uint pid; GetWindowThreadProcessId(GetForegroundWindow(), out pid);
                if (pid != 0) name = Process.GetProcessById((int)pid).ProcessName + ".exe";
            }
            catch { }
            if (name != last)
            {
                last = name;
                try { Console.Out.WriteLine("fg " + name); Console.Out.Flush(); } catch { return; }
            }
            Thread.Sleep(400);
        }
    }
}
