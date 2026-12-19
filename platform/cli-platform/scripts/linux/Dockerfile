FROM node:24-bookworm
RUN apt-get update \
  && apt-get install -y --no-install-recommends systemd systemd-sysv dbus-user-session libpam-systemd polkitd \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g pnpm@11 \
  && useradd --create-home --shell /bin/bash ada
STOPSIGNAL SIGRTMIN+3
CMD ["/sbin/init"]
