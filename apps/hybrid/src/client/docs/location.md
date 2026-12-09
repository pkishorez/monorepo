## What it is

Where the device is, as a latitude and longitude with how sure it is, in
metres. The app reads it once, or follows the device as it moves. The
person is asked first, and can say no.

## Why it matters

- Maps, nearby places, delivery tracking and check-ins all start from
  where someone is.
- Asking only when the person presses something they understand gets far
  more yeses than asking as the app opens.
- The same code reads Core Location on iOS, Android's location services and
  the browser's Geolocation.

## What it can do

- **Ask**: show the system's permission prompt, once.
- **Read once**: the position now, quick and rough from Wi-Fi and cell
  towers, or slower and closer from GPS.
- **Follow**: every new position as the device moves, until the page stops
  watching.
- **Say why not**: not asked yet, denied, location services off, or no
  location here at all.

## Limits

- Once denied, only the person can turn it back on, in the browser's or the
  system's settings. The app can't ask again.
- Following stops when the app is closed or in the background. Tracking a
  route with the app closed needs a background location capability, which
  this isn't.
- On a computer without GPS, the position comes from Wi-Fi and can be off
  by hundreds of metres.
- A page must be on https to read location at all.
