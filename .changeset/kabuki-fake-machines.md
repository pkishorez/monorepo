---
'@kestack/kabuki': patch
---

A FakeWorld holds Machines: sets of Fakes apart, each named `<machine>.<fake>`, whose services `world.machine(name)` gives to the programs that run on that Machine. Connect's fake world runs one Launcher and Connect server for each Computer this way.
