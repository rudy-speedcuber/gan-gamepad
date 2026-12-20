# GAN Cube Gamepad

Turn a GAN Bluetooth smart cube into a virtual Xbox 360 controller on Windows 10/11 x64, with optional mouse control and automatic per-game profiles. Runs 100% offline.

## Features

- Virtual Xbox 360 controller via [ViGEmBus](https://github.com/nefarius/ViGEmBus/releases) (no Game Bar popups when Xbox Game Bar is absent)
- All cube moves configurable as toggle or pulse binds, including 180-degree double turns (`R2`, `L2`, `U2`, `D2`, `F2`, `B2`)
- Gyroscope-to-stick mapping with axis calibration wizard, deadzone, smoothing, response curve, and auto-zero at rest
- Optional right-stick-to-mouse cursor control and mouse button binds
- Move combos, per-application profile auto-switching, always-on-top Picture-in-Picture overlay, and auto-reconnect
- Minimalist English UI with automatic light/dark theme

## Default Bindings

Hold the cube with **white on top**, **green toward you**, and **red on the right**. Every bind defaults to toggle mode.

| Turn | Action |
| :--- | :--- |
| `R` / `R'` | A / B |
| `U` / `U'` | X / Y |
| `F` / `F'` | RT / LT |
| `L` / `L'` | LB / RB |
| `D` / `D'` | LS / RS (stick clicks) |
| `B` / `B'` | Back / Start |
| `U2` | Reset sticks + zero gyro |
| `R2` / `L2` | D-pad right / left |
| `D2` / `F2` | D-pad down / up |
| `B2` | Release all |

**Gyroscope (enabled by default):** Yaw -> Right stick X, Pitch -> Left stick Y (inverted), Roll -> Right stick Y.

## Requirements

- Windows 10/11 x64
- Microsoft Edge or Google Chrome (used for the `--app` window and Web Bluetooth)
- Bluetooth adapter and a supported GAN smart cube
- ViGEmBus driver (bundled in the portable archive and installed on first launch)

## Build From Source

Requires Node.js and Windows .NET Framework 4.0 `csc.exe` (built into Windows).

```powershell
npm install
npm run build      # bundles src/main.js -> public/app.js
npm start          # runs local dev server at http://localhost:8765
```

To build the standalone portable archive (`dist\GanCubeGamepad.zip`):

```powershell
.\pack.ps1
```

`pack.ps1` runs `npm run build`, syntax-checks `server.js`, compiles `GanCubeGamepad.exe` and `MouseHelper.exe`, bundles `node.exe` and `ViGEmBus_Setup.exe`, and creates `dist\GanCubeGamepad.zip`.

## Portable Usage

1. Extract `GanCubeGamepad.zip` to any folder.
2. Double-click `GanCubeGamepad.exe` (approve the administrator prompt on first run to install ViGEmBus).
3. Wake the cube by turning any face, then click **Connect cube**.
4. Closing the app window stops the background server automatically.

## License

This project is licensed under the [MIT License](LICENSE).
