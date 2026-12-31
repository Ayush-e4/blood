# Runs relive and the script that acts as the user. Holds nothing from the host.
FROM ubuntu:26.04
ADD https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb /tmp/chrome.deb
RUN apt-get update -q \
 && apt-get install -qy --no-install-recommends /tmp/chrome.deb nodejs ca-certificates fonts-liberation \
 && rm -rf /tmp/chrome.deb /var/lib/apt/lists/*
RUN useradd --create-home tester
USER tester
WORKDIR /home/tester
