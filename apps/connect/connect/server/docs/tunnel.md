# The free tunnel

What cloudflared and Cloudflare do, which the code cannot show.

- **An address is told to Cloud as soon as cloudflared says it is connected.**
  It works from then until cloudflared stops, but its name may not be known
  everywhere yet: for about 15 seconds the DNS says it does not exist, and a
  device that asks then may keep that answer for a minute or more. So the
  Connect UI keeps trying an address it cannot reach.
- **Quick tunnels are for testing.** Cloudflare promises no uptime, allows 200
  requests at a time, and gives a new address each time one opens.
