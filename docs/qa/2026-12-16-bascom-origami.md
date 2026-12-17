# Origami for Kids at Bascom Library

Checked [San José Public Library’s December 22 listing](https://sjpl.bibliocommons.com/v2/events/6a83713669166f088b92df80) on December 16, 2026 at 9:00 p.m. Pacific. The event runs from 3:15 to 4:15 p.m. Pacific. Both booking panels require registration, while the program description recommends it and explicitly makes it optional. The listing does not settle whether a family can attend without registering.

The form showed a 3:15 p.m. close. Its active registration window ended at the event start, while the feed’s one-minute offset produced 3:14 p.m. South Bay Today displayed “Reserve ahead” and repeated the conflicting program sentence. For this occurrence, explain both instructions, refer families to Bascom Library and omit a definitive deadline. Keep later booking instructions, revised deadlines, full or closed notices and cancellations authoritative.

The regression in [the SJPL import tests](../../scripts/events/sjpl-registration-windows.test.mjs) covers a fresh import, another refresh, a retained listing, both public URL formats and a refresh in the minute before the program starts. Replaying the library’s captured event through the importer and copy review twice preserved the program, age recommendation and suggested reading. The published calendar correction changes one listing and leaves the source snapshots intact.
