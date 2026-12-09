---
'@kestack/web-platform': patch
---

The Sidebar's effects are now `overlay`, `push` and `stage`; `reveal`, `scale` and `door` are gone. Under `push` and `stage` the drawer and all around the page are the page's own background, with no shadow or border, so the screen's edges and the system bars never change color, and the page takes a light wash of its ink as it moves aside; under `stage` it also steps back and turns a little away. Switching effects no longer leaves the last one's motion behind.
