---
'@kestack/connect': patch
'@kestack/connect-cloud': patch
'@kestack/connect-plugin-todos': patch
'@kestack/connect-plugin-bot': patch
---

Every Instance serves the files in its data folder's `assets` folder on the tunnel at `/plugin-assets/<computer id>/<plugin>/<instance>/<file>`, with no Key and from any origin: typed by their name, with byte ranges so a video seeks, and nothing outside the folder. They are public to anyone with the URL, so nothing sensitive belongs there. A Plugin names a file by its Asset Ref, that path, which never names the tunnel: `ke-connect` hands each Instance its prefix in `PLUGIN_ASSETS`, and `Plugin.assets` gives a file's ref and lists the folder. Every `instancesOf` list now carries `origins`, each Computer's tunnel URL or null, and `resolveAsset` and `resolveAssets` from `@kestack/connect/plugin` put it in front of a ref. The todos screen shows the images and videos in its Instance's assets folder.
