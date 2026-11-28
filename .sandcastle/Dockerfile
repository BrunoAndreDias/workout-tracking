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
ARG PLAYWRIGHT_VERSION=1.63.0
ARG CLAUDE_CODE_VERSION=2.1.332
ARG SKILLS_CLI_VERSION=1.9.1
ARG MATT_SKILLS_REF=v1.3.2

RUN groupmod -o -g $AGENT_GID node \
  && usermod -o -u $AGENT_UID -g $AGENT_GID -d /home/agent -m -l agent node

ENV PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
RUN npx --yes playwright@${PLAYWRIGHT_VERSION} install --with-deps chromium \
  && chown -R ${AGENT_UID}:${AGENT_GID} /opt/ms-playwright

USER ${AGENT_UID}:${AGENT_GID}

RUN curl -fsSL https://claude.ai/install.sh | bash -s ${CLAUDE_CODE_VERSION}
ENV PATH="/home/agent/.local/bin:$PATH"

RUN cd /tmp && DISABLE_TELEMETRY=1 npx --yes skills@${SKILLS_CLI_VERSION} add mattpocock/skills@${MATT_SKILLS_REF} \
    -g -a claude-code -s pr tdd code-review diagnosing-bugs -y --copy \
  && for skill in pr tdd code-review diagnosing-bugs; do \
    test -s "/home/agent/.claude/skills/$skill/SKILL.md" || { echo "skill $skill is missing from ~/.claude/skills" >&2; exit 1; }; \
  done

WORKDIR /home/agent

ENTRYPOINT ["sleep", "infinity"]
