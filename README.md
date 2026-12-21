# Smart ORB

A free, offline learning tool for Oil Record Book Part I (machinery space operations).

Enter your tank arrangement and operations. Smart ORB keeps a running ROB for each tank and prepares unsigned draft entries in the standard code and item format.

**Open it:** https://orb.saltshell.dev

![Tank inventory of the example vessel: retained quantities and capacity for each tank](docs/images/tank-inventory.png)

## What it does

- Keeps a calculated ROB for bilge and sludge tanks, with capacity and fill level.
- Records transfers, disposal, evaporation, OWS operations, bunkering and weekly inventory.
- Flags differences that need a look, for example a loss that no operation explains.
- Prepares an unsigned draft entry for each operation.
- Exports the vessel settings and records to an Excel workbook that works on its own.

## How to use it

1. Open the page. Look around the example vessel, or select **Set Up Your Vessel**.
2. In **Settings**, enter your tank names, capacities and equipment rates.
3. Enter the opening ROB. Use **ROB Correction** only for measured differences. Transfers and disposal are entered as operations.
4. Enter each operation as it happened. The ROB updates and the draft appears under **ORB Draft**.

![A 0.75 m³ transfer: tank balances before and after, and the draft entry](docs/images/transfer-to-draft.png)

Duration estimates come from the equipment rates in Settings. They are not actual running times.

## Your data

Records stay in your browser. Nothing is sent anywhere. In **Settings**, use **Back up** to save a JSON copy, and **Restore backup** to load it on another computer.

The Excel workbook is a separate copy, not kept in sync. If an operation does not fit the workbook layout, the export says so.

## Offline use

Download `Smart-ORB-offline.html` from the site and open it in any browser. It works without internet.

## Important

Smart ORB is a learning tool. It is not an approved electronic Oil Record Book, and Part II is not covered. All drafts are unsigned. Check every entry against the actual operation, your vessel's procedures and flag requirements before writing it in the official record.

## Build

```sh
node build.mjs
node tests/smoke.test.cjs
```

## License

See [LICENSE](LICENSE).
