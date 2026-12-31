# db/memory — Ubiquitous Language

The Memory adapter. It realizes the shared [[db]] **StdTable contract** as ephemeral state available anywhere the toolkit can run, without a database or platform binding. This glossary defines only where Memory diverges from the shared kernel. See the root `CONTEXT-MAP.md`.

## Language

**Memory table**:
What `Memory.layer` makes: one isolated, immediately usable in-memory table for a shared [[db]] **StdTable**. Its state belongs to the Layer it gives back, so everything given that Layer shares the state while another `Memory.layer` starts empty.
_Avoid_: Memory binding (retired term).

**Memory lifetime**:
The lifetime of a **Memory table** within one JavaScript runtime. Its state is never persisted and becomes unreachable with its Layer; building that Layer again does not reset it. Nothing outlives it, so it has no [[db]] **Table mode** and no setup.
_Avoid_: Session, process-global database, layer lifetime.

**Memory read consistency**:
Primary, LSI, and GSI access patterns observe the latest completed Memory write.
