<div align="center">

# Betaflight Background Text Maker

**Type your own text for the screen in your FPV goggles, and get a Betaflight firmware file with it inside.**

For HDZero and analog. Everyone on HDZero sees it, without a custom font or SD card. Works on more than 600 flight controllers.

[**Open the tool**](https://jovills.github.io/beta-flight-background-text-maker/) &nbsp;·&nbsp;
[Picture version for analog](https://github.com/Jovills/Betaflight-custom-background-maker) &nbsp;·&nbsp;
[Report a problem](https://github.com/Jovills/beta-flight-background-text-maker/issues)

<img src="docs/screenshot.png" alt="The page: text fields and line art on the left, a view through the goggles and the drawing tools on the right" width="900">

</div>

> **Not tried on a real drone yet.** Everything was tested on Betaflight's simulator and on HDZero's own transmitter and goggle code running on a computer. Take the props off, save your settings first, and please [report](https://github.com/Jovills/beta-flight-background-text-maker/issues) how it goes, with the name of your board.

## How to use

1. **Open the tool**, or download `index.html` and open it. It runs in your browser, and your text and pictures stay there. It only goes online to get the firmware.
2. **Choose HDZero or analog** at the top, then **type your text and pick a preset.** You can also add line art or pixel art, boxes with moving sticks, live readings or a picture.
3. **Draw on it if you like.** Press **Draw** for a pencil, eraser, line, box, fill and text, with every symbol the goggles have: skulls, drones, batteries, arrows. Put them where you want.
4. **Choose your flight controller** by the name Betaflight uses for it, such as `HGLRCF722MINI`, or press **Read from drone** with the USB cable plugged in (Chrome or Edge, with Betaflight Configurator closed).
5. **Pick the firmware**, if the ready-made one is not what you want. See below.
6. **Get the firmware file** and flash it: Configurator → Update Firmware → Load Firmware [Local]. Run `diff all` in the CLI tab and save the text first, because flashing wipes your settings.

The screen shows from power-up until you arm. Push the pitch or throttle stick up to hide it earlier. With moving sticks on, it stays until you arm. Warnings always stay on top.

## Your own build

Press the **Firmware** button above **Get firmware file** and choose **My own build**:

- **Betaflight version:** 2026.12.2, 2026.6.2, 2025.12.5 or 4.5.5
- **OSD type:** digital, analog or both
- **Radio, telemetry and motor protocol**
- **Options:** Race Pro, GPS, LED strip, altitude hold and the rest of Betaflight's list
- **Custom defines:** `NAME` or `NAME=VALUE`, with spaces between them

If nobody has used the same combination before, the page sends you to GitHub with a request that is already filled in. Press **Create** there and go back to the page. GitHub builds the firmware, usually within two minutes, and the page saves it by itself. You need a free GitHub account for this, and the request with your board and options is public. Your text and pictures are not in it.

## Changing the text later

- **Over USB:** type the new text and press **Write to drone**. No flashing. Drones flashed before 31 December 2026 need the new firmware once for moving sticks.
- **In Betaflight Configurator:** choose **Aircraft name** as the big text. It then follows the name in the Configuration tab.
- **In the CLI tab:** `prearm bigtext NEW NAME`, then `save`.

`prearm off` and `save` bring back Betaflight's own screen. Do that before a race where the limits get checked.

<div align="center"><img src="docs/presets.png" alt="Four screens: a transmitter in line art, skulls, a big battery voltage and a picture made of symbols" width="800"></div>

## Analog drones

Choose **Analog PAL** or **Analog NTSC**, the same as your camera. If you are not sure, NTSC fits on both. Everyone who watches your video sees the screen, in white and black.

1. Flash the firmware file from the ZIP once.
2. Plug in the battery and the USB cable, close Configurator and press **Write to drone**. This puts the picture into the OSD chip and the text into the drone. The letters of your own font stay as they are, unless you choose other letters under **More options**.

Without Chrome or Edge, load `background.mcm` from the ZIP with the Font Manager in Configurator's OSD tab instead. The **Line art** preset needs no font at all.

## Fonts

Press **Import a font** under the small text, or drop the file on the page. It takes `.mcm` files for analog, `BTFL_000.bmp` and `BTFL_FHD_000.bmp` for HDZero, or a ZIP with them. You can make or download those at [OSD Lab](https://pawelos.com/osdlab/), [OSD Fonts](https://rotordeck.com/osd-fonts/) or in Betaflight Configurator. An `.mcm` font works on HDZero too.

- **Analog:** the font goes into the OSD chip, so everyone who watches your video sees it, and your normal OSD gets it as well.
- **HDZero:** the letters come from the goggles. Another font therefore only shows in goggles that have it on their SD card.

## Or just change the Betaflight logo

Press **The Betaflight logo** at the top, import a picture, and it takes the place of the logo that shows when the drone starts. This works with ordinary Betaflight, without flashing.

- **Analog:** press **Write logo to drone**. Only the 96 characters of the logo are written, so your own font on the drone stays as it is.
- **HDZero:** the font is on the SD card of the goggles, not on the drone. Import your own `BTFL_000.bmp` and `BTFL_FHD_000.bmp` from `resource/OSD/FC`, or use the standard font, and get them back with only the logo changed. Goggles without this font keep showing the Betaflight logo.

If the text screen of this tool is switched on, it shows instead of the logo.

## Good to know

- The ready-made firmware is Betaflight **2026.6.2** with the Race Pro options, LED strip support and this one screen. Boards with 512 KB of flash come without GPS.
- Letters and pictures are built from the symbols that every pair of HDZero goggles already has, on a grid of 50 by 18. Simple logos come out well. Photos do not: there are too few symbols for a face.
- **More options** has a full-colour mode. It needs a font file on your goggles' SD card, and only your goggles show it correctly.
- Not supported: boards with STM32H750, STM32H730, STM32N657 or RP2350.

## For developers

| Folder | What is in it |
| --- | --- |
| `src` | The page. `python3 build.py` puts it together into `index.html` |
| `firmware` | The changes to Betaflight as a patch for each version, and the scripts that build the boards |
| branch `firmware` | The built files, made by the Firmware workflow whenever the patch changes |
| branch `builds` | Builds with their own options, made by the Custom firmware workflow for each request |

## License

[GNU General Public License v3.0](LICENSE). Licences of the letters: [`src/FONT-LICENSES.md`](src/FONT-LICENSES.md). Not affiliated with Betaflight or HDZero.
