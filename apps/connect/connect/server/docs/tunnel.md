# The free tunnel

What cloudflared and Cloudflare do, which the code cannot show.

- **An address is told to Cloud as soon as cloudflared says it is connected.**
  It works from then until cloudflared stops, but its name may not be known
  everywhere yet: for about 15 seconds the DNS says it does not exist, and a
  device that asks then may keep that answer for a minute or more. So the
  Connect UI keeps trying an address it cannot reach.
- **Quick tunnels are for testing.** Cloudflare promises no uptime, allows 200
  requests at a time, and gives a new address each time one opens.
- **cloudflared can keep running with a dead tunnel**, for example after the
  Computer slept. Cloudflare then answers its address with status 530. So the
  service asks for its own address every minute. Three misses in a row while
  Cloudflare itself answers, and the tunnel counts as closed; Connect opens a
  new one and tells Cloud. Without internet nothing is judged, and a Computer
  that never got any answer from its own address, such as one whose network blocks the
  name, does not judge it either.
