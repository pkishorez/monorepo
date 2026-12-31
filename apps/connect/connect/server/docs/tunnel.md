# The free tunnel

What cloudflared and Cloudflare do, which the code cannot show.

- **An address is told to Cloud only once its name exists.** cloudflared is
  connected in about 6 seconds, but for about a minute the DNS says the name does not
  exist, and a device that asks then keeps that answer for a minute or more. So
  the service asks Cloudflare's own name server first, once a second. Never
  ask the Computer's usual DNS: it would keep the wrong answer too. Where the
  name server can't be asked, or after two minutes, the address is told anyway, and
  the Connect UI keeps trying.
- **Quick tunnels are for testing.** Cloudflare promises no uptime, allows 200
  requests at a time, and gives a new address each time one opens.
- **cloudflared can keep running with a dead tunnel**, for example after the
  Computer slept. Cloudflare then answers its address with status 530. So the
  service asks for its own address every minute. Three misses in a row while
  Cloudflare itself answers, and the tunnel counts as closed; Connect opens a
  new one and tells Cloud. Without internet nothing is judged, and a Computer
  that never got any answer from its own address, such as one whose network blocks the
  name, does not judge it either.
