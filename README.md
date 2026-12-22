# Smart ORB

Smart ORB is a learning and support tool for Oil Record Book Part I (machinery space operations). Use it to check your entries before you write them in the official book: follow the ROB of each tank, see that the figures add up, and see how each operation is usually written. It also helps engineers who are new to the ORB get familiar with the codes, item numbers and entry formats.

**Open it:** https://orb.saltshell.dev

It is free, runs in the browser and also works offline. Your records stay on your computer.

![Dashboard of the example vessel: Retained quantities, checks and the tank inventory](docs/images/dashboard.png)

## Quick start

1. Open the page and look around the example vessel.
2. Select **Set Up Your Vessel**. Enter the vessel details, equipment rates and tanks, then select **Complete Vessel Setup**.
3. Enter the opening ROB in **ROB Correction**.
4. Enter each operation in **Operations**, as it happened. The ROB updates and the entry appears in **ORB Draft**.

## Top bar

The top bar is the same on every screen.

- **Vessel picker:** Switches between your vessels and the example vessel. Each vessel has its own tanks, settings and records.
- **Set Up Your Vessel:** Starts a new vessel profile. The button changes with the situation: **Finish Vessel Setup** while setup is open, **Open Your Vessel** when you have one but are viewing the example, and **Vessel Settings** when your own vessel is selected.
- **Export Excel:** Saves the selected vessel's settings and records as an Excel workbook. See [Excel export](#excel-export).
- **Print / PDF:** Opens ORB Draft and the browser's print window.

## Screens

### Dashboard

The current state of the vessel on one page.

- **Oil Residue Retained** and **Bilge Water Retained:** Total ROB and percentage of total capacity.
- **Sludge Inventory · Next Due:** Seven days after the last weekly inventory (C 11).
- **Add Sounding** opens ROB Correction. **+ Operation** opens Operations.
- **Operation Checks, OWS Status, Latest Saved Operation:** Number of errors and flagged records, recorded OWS failure and seal status, and entry counts.
- **Review Warnings:** Flagged records grouped by cause. See [Warnings and flags](#warnings-and-flags).
- **Tank Inventory:** Capacity, calculated ROB and fill of each tank. **Watch Level** starts at 80 % and **High Level** at 90 %.
- **Inventory Trend, Operation Totals, Recent Operations:** A chart of the ROB, totals for the latest month with records, and the last eight entries. **All Operations** opens the full list.

On a phone the same page is shown in a narrow layout:

<img src="docs/images/dashboard-phone.png" width="300" alt="Dashboard on a phone: Top bar, tabs, retained quantities and operation checks">

### ROB Correction

For the opening ROB and for measured differences. It updates the ROB and does not create an ORB entry.

- Enter the date, trim and observer name, then the measured volume of each tank. Leave tanks you did not measure blank.
- **Measurement Method** is **Direct Volume (m³)**. **Sounding (cm)** is also available for tanks with a calibration table in Settings.
- State the reason for the difference. The form shows whether the change is accepted as a routine gain or flagged.
- **Save ROB Correction** saves it. Earlier ones are listed under **Observation History**.

If the difference comes from a transfer, disposal or other operation, enter that operation instead.

![ROB Correction: Measured volumes for two tanks, accepted as a routine gain](docs/images/rob-correction.png)

### Operations

For entering what was done. Select the **Operation Type** and the form shows the fields it needs. The types cover sludge (C), bilge water (D), oil filtering equipment failure (F), accidental discharge (G), bunkering (H) and additional entries such as seals, OWS tests and notes (I).

- **ROB Impact:** Tank quantities before and after, shown before you save.
- **Recommended Duration:** Quantity divided by the equipment rate in Settings. It is not an actual running time and is not written in the entry.
- **Draft Preview:** The entry as it will appear in ORB Draft.
- **Earlier missed operation (late entry):** Marks the entry as late and uses the date it was recorded.
- **Save Operation** stays disabled until the required fields are valid.

![Operations: A 0.5 m³ sludge transfer with its ROB impact and draft preview](docs/images/operations.png)

**Operation History** lists all records, with a search field and **Export Operations CSV**. **Details** opens one record with its checks, tank ROB and draft. From there, **Void Draft** cancels an entry but keeps it in the history with your reason. **Correct Draft** opens the entry for correction: The old one is voided and the new one says that it corrects an earlier entry.

![Details of a 0.75 m³ transfer: Tank ROB before and after, and the draft entry](docs/images/transfer-to-draft.png)

### ORB Draft

All operations as unsigned draft entries, with date, code, item number and record of operations.

- **From Date**, **To Date** and **Search Draft Text** limit the list.
- **Export CSV** saves the entries shown. **Print / Save PDF** opens the print window.
- **Duration Estimate** is a side column for your own check. It is not part of the ORB and is not printed.
- Signature lines are marked **UNSIGNED**. Names come from the entry or from Settings.
- A record with errors shows **REVIEW REQUIRED** in place of its draft.

![ORB Draft: Entries for OWS valves unsealed and bilge water discharged through 15 ppm equipment](docs/images/orb-draft.png)

### Writing Reference

How each operation is usually written. Open an operation to see an example entry in the four ORB columns with a short note. Most have the matching example number in the INTERTANKO guide. The examples are fictional and independent of your vessel.

**Reference Documents** links to the INTERTANKO guide, IMO MEPC.1/Circ.736/Rev.2, the AMSA marine notice and IMO MEPC.314(74). These links need internet.

![Writing Reference: Example entry for incineration of sludge, C 12.3](docs/images/writing-reference.png)

### Input Guide

For people who fill in the Excel workbook by hand. It shows worked examples in the same columns as the workbook's INPUT sheet. Colours show which cells to enter, which are conditional, which are automatic and which stay blank. Some examples show an error or a warning on purpose. Scroll right to column BO for an explanation of each row.

![Input Guide: Worked examples with source tank, destination tank, quantity and times](docs/images/input-guide.png)

### Settings

- **Vessel Details:** Vessel name, IMO number (optional), engineer names and OWS valve designation.
- **Equipment Rates and ROB Checks:** ROB tolerance and maximum rates of the sludge pump, bilge pump, OWS, incinerator and boiler. A blank rate gives no duration estimate.
- **Options:** Include the bilge inventory (I) with the weekly C 11 entries, check the OWS seal sequence, and confirm an approved deck slop transfer arrangement.
- **Save Settings** saves these fields. **+ Add Vessel** or **+ Add Another Vessel** starts a new profile.
- **Tank Register:** Name, IOPP role, capacity, evaporation rate, ROB gain policy and calibration table of each tank. Use **+ Add Tank** and **Edit**. Role, capacity and calibration are locked once the vessel has records.
- **Bunker / Bulk LO Tank Register:** Names and optional maximum MT of up to 12 receiving tanks.
- **Offline and Backup:** **Download HTML**, **Back Up** and **Restore Backup**.

![Settings: Tank Register with role, capacity and ROB gain policy of each tank](docs/images/settings.png)

## Warnings and flags

| Status | Meaning |
| --- | --- |
| **Balanced** | No errors or warnings. |
| **ROB Updated** | A measured gain was accepted under the tank's ROB gain policy. |
| **Warning** | Something to look at, for example a missing evaporation rate or entry time. |
| **Unexplained ROB** | A measured ROB differs from the calculated ROB and no reason was given. |
| **Review Required** | Required data is missing or not possible, for example a negative ROB or a tank over capacity. |
| **Voided** | Cancelled entry, kept in the history. It has no effect on the ROB. |

The ROB gain policy is set for each tank. With **Routine Gains Allowed**, a measured rise is normal. With **Both Directions Checked**, a rise is flagged too. A fall outside the ROB tolerance is always flagged.

A flag is a reason to check the facts. Do not enter an operation that did not happen to make the figures agree.

## Your data

Records are saved in your browser. Nothing is sent anywhere. Clearing the browser's site data deletes them, so keep a backup.

- **Back Up** saves all vessels and records in one file, `smart-orb-backup.json`.
- **Restore Backup** loads that file, also on another computer. It replaces all vessels in the browser and asks before it does.

The example vessel is for exploring. When a new version of the page has newer example records, the example vessel is reset and records added to it are removed. Your own vessels are not changed.

## Offline use

Select **Download HTML** in Settings, or the download link at the bottom of the page. Open `Smart-ORB-offline.html` in a browser. It needs no internet and includes the Excel template.

The offline file and the website keep separate records. Use **Back Up** and **Restore Backup** to move them.

## Excel export

The workbook has its own formulas and works without this page. It is a separate copy: Later changes on one side do not appear on the other.

The workbook has fixed slots: One bilge tank, five sludge tanks, 12 bunker or LO tanks and 1,500 records. Some operation types have no place in it. If something does not fit, the export stops and says why.

The workbook needs a reason for every ROB difference. For a gain accepted under the tank's ROB gain policy, the export writes `Routine accumulation` unless you entered a reason. It also needs a time for every row. The export does not invent missing times: The app shows a warning and the workbook shows an error for that row.

## Important

Smart ORB is a learning tool. It is not an approved electronic Oil Record Book, and Part II is not covered. All drafts are unsigned. Check every entry against the actual operation, your vessel's procedures and flag requirements before writing it in the official record.

## Build

```sh
node build.mjs
node tests/smoke.test.cjs
```

## License

See [LICENSE](LICENSE).
