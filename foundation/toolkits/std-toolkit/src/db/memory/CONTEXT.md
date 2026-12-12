# db/memory — Ubiquitous Language

The Memory adapter. It realizes the shared [[db]] **StdTable contract** as ephemeral state available anywhere the toolkit can run, without a database or platform binding. This glossary defines only where Memory diverges from the shared kernel. See the root `CONTEXT-MAP.md`.

## Language

**Memory binding**:
The result of `Memory.bind` (`MemoryBinding`): one isolated, immediately usable in-memory table for a shared [[db]] **StdTable**. Its state belongs to the binding, so every layer built from it shares the state while another `Memory.bind` starts empty.
_Avoid_: Memory adapter table and `Memory.make` (retired terms), InMemoryTable, test database, global memory store.

**Memory lifetime**:
The lifetime of a **Memory binding** within one JavaScript runtime. Its state is never persisted and becomes unreachable with the binding; Effect layer construction does not reset or recreate it. Nothing outlives it, so a Memory table has no [[db]] **Table mode**, and its `setup` creates nothing: it only checks that the StdTable holds every entity defined on its table.
_Avoid_: Session, process-global database, layer lifetime.

**Memory read consistency**:
Primary, LSI, and GSI access patterns observe the latest completed Memory write.
