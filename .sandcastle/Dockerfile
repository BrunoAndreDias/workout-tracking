FROM node:24-bookworm

RUN apt-get update && apt-get install -y git curl jq lsof \
  && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg \
  | dd of=/usr/share/keyrings/githubcli-archive-keyring.gpg \
  && echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
  | tee /etc/apt/sources.list.d/github-cli.list > /dev/null \
  && apt-get update && apt-get install -y gh \
  && rm -rf /var/lib/apt/lists/*

ARG AGENT_UID=1000
ARG AGENT_GID=1000

RUN groupmod -o -g $AGENT_GID node \
  && usermod -o -u $AGENT_UID -g $AGENT_GID -d /home/agent -m -l agent node

COPY .sandcastle/versions.env package-lock.json /tmp/pins/

ENV PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
RUN version="$(node -p "require('/tmp/pins/package-lock.json').packages['node_modules/playwright'].version")" \
  && npx --yes "playwright@$version" install --with-deps chromium \
  && chown -R ${AGENT_UID}:${AGENT_GID} /opt/ms-playwright

USER ${AGENT_UID}:${AGENT_GID}

RUN . /tmp/pins/versions.env && curl -fsSL https://claude.ai/install.sh | bash -s "$CLAUDE_CODE_VERSION"
ENV PATH="/home/agent/.local/bin:$PATH"

RUN . /tmp/pins/versions.env && skills="$(echo "$MATT_SKILLS" | tr , ' ')" \
  && cd /tmp && DISABLE_TELEMETRY=1 npx --yes "skills@$SKILLS_CLI_VERSION" add "mattpocock/skills@$MATT_SKILLS_REF" \
    -g -a claude-code -s $skills -y --copy \
  && for skill in $skills; do \
    test -s "/home/agent/.claude/skills/$skill/SKILL.md" || { echo "skill $skill is missing from ~/.claude/skills" >&2; exit 1; }; \
  done

WORKDIR /home/agent

ENTRYPOINT ["sleep", "infinity"]
