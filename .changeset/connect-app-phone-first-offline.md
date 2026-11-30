---
'@kestack/connect': patch
'@kestack/connect-cloud': patch
'@kestack/web-platform': patch
'@kestack/use-gesture': patch
---

The Connect App is rebuilt for a phone first. Its screens stack as a phone
app's do: the real screen below is drawn under the top one, a back swipe
follows the finger from anywhere on the screen, and the back button and the
browser's back slide the screen off from rest. Home lists the Plugins and
the Computers; a Computer lists its Instances and adds one, on the Process
or the Docker Runner, from a sheet; an Instance's Status Page says why it
failed, shows its log, and stops, starts, restarts and deletes it, saying
where its data stays. Everything it shows is kept on the phone in a
std-toolkit Replica, one per Account, read first and refreshed from Connect
Cloud: offline it shows that copy with how old it is and turns off what
needs Connect Cloud, with the reason. A Computer or an Instance leaves the
copy only when Connect Cloud answers without it. An error from adding an
Instance stays until you change the sheet.

`@kestack/web-platform/ui/blocks`: `stack` (`Stack`, `StackScreen`,
`StackBack`, `Dock`), `status-dot`, `stale-banner` and `freshness`, the
screen pieces an app and its plugins share. `@kestack/use-gesture`: a back
button tapped on a touch screen takes the screen off again; the tap's own
end no longer stopped it.
