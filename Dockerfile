# Base image
FROM node:26-trixie-slim@sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818

# Environment variables
ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_BROWSER_PATH=/usr/bin/google-chrome-stable

# Build arguments (only used while building, not kept in the image)
ARG DEBIAN_FRONTEND=noninteractive
# Deno release and the checksum of its zip file (Renovate updates both together, see renovate.json)
ARG DENO_VERSION=v2.9.10
ARG DENO_CHECKSUM=8ce63c0f2940d01c56d01c24669876398f2308ace98791f0648e882e09cb2b63

# Copy repository (owned by the user that runs metrics, so no second copy is stored in a later layer)
COPY --chown=node:node . /metrics
WORKDIR /metrics

# Setup
RUN apt-get update \
  # Install latest chrome stable package (signed keyring, apt-key is gone) and fonts to support major charsets
  && apt-get install -y --no-install-recommends wget gnupg ca-certificates \
  && wget -q -O - https://dl.google.com/linux/linux_signing_key.pub | gpg --dearmor -o /usr/share/keyrings/google-chrome.gpg \
  && echo "deb [arch=amd64 signed-by=/usr/share/keyrings/google-chrome.gpg] http://dl.google.com/linux/chrome/deb/ stable main" > /etc/apt/sources.list.d/google-chrome.list \
  && apt-get update \
  && apt-get install -y --no-install-recommends google-chrome-stable fonts-ipafont-gothic fonts-wqy-zenhei fonts-thai-tlwg fonts-noto-core fonts-freefont-ttf libxss1 libx11-xcb1 libxtst6 lsb-release \
  # Install deno for miscellaneous scripts (release and checksum set above)
  && apt-get install -y --no-install-recommends curl unzip \
  && curl -fsSL -o /tmp/deno.zip "https://github.com/denoland/deno/releases/download/${DENO_VERSION}/deno-x86_64-unknown-linux-gnu.zip" \
  && echo "${DENO_CHECKSUM}  /tmp/deno.zip" | sha256sum -c - \
  && unzip -q /tmp/deno.zip deno -d /usr/local/bin \
  && chmod +x /usr/local/bin/deno \
  && rm /tmp/deno.zip \
  # Build tools for native node modules (ruby/licensed dropped: rugged no longer builds, only used by optional licenses plugin)
  && apt-get install -y --no-install-recommends git g++ make \
  # Install python for node-gyp
  && apt-get install -y --no-install-recommends python3 \
  # Clean apt/lists
  && rm -rf /var/lib/apt/lists/* \
  # Output folder for the action (a mounted folder replaces it), owned by the user that runs metrics
  && mkdir /renders \
  && chown node:node /renders

# Run as the base image's ordinary user (uid 1000) from here on
USER node

# Install node modules and rebuild indexes
RUN npm ci \
  && npm run build

# Execute GitHub action
ENTRYPOINT ["node", "/metrics/source/app/action/index.mjs"]
