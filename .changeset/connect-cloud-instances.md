---
'@kestack/connect-cloud': patch
---

Connect Cloud keeps Instances per Computer in place of enabled Plugins. Every Catalog Plugin enabled by default has its `default` Instance on every Computer unless its User deleted it, and the App API adds, deletes, stops and starts Instances (`AddInstance`, `DeleteInstance`, `StopInstance`, `StartInstance`), lists a Computer's (`Instances`) and lists the `Catalog`, refusing a bad name, a name taken and an unknown Plugin with typed errors. `EnablePlugin`, `DisablePlugin` and `Plugins` are gone. The Heartbeat answers v3, each Instance with its Release's `minConnect`. The Catalog is read from each Plugin's Release Log, so `serveOver` and `serve` no longer take `contracts`, and a Catalog entry carries `minConnect`, `about` and `mcp`.
