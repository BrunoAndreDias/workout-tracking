# How a factory run is split

How each factory workflow keeps `FACTORY_PAT` away from the agent. This page is part of [ADR-0009](adr/0009-software-factory-security-model.md), and [the factory workflows](factory-workflows.md) give each workflow's steps.

Every workflow that runs an agent splits the run into jobs, and each job gets a fresh runner:

- A prepare job holds the PAT and runs no code from a branch. It labels, refuses, and reads what the agent needs from GitHub: the ticket, the threads, the spec or the batch. When that takes a script, it checks out `main` and installs with `npm ci --ignore-scripts` and no dependency cache. It uploads what it read as the `agent-input` artifact.
- The agent job holds no GitHub write token. It checks out the branch, sets the agent up, runs it and `npm run check`. Then `.github/actions/agent-hand-over` uploads the `agent-handoff` artifact: the new commits as a git bundle, the files the finish job posts and the screenshots. The posted files are the body, the verdict, the replies or the summary. The agent job's failure reason crosses as a job output.
- A finish job holds the PAT, runs with `if: always()`, and reads the agent job's result and outputs. It runs no code from the agent's branch: no install, no `node .sandcastle/...` from that branch, no local action. It checks out `main` only for git's objects and for `main`'s own scripts, such as `already-built.sh`. Everything from the artifact is data, posted with `--body-file` or read with `jq`.

`.github/actions/agent-take-commits` runs in the finish job. It fetches the bundle and checks that the commits build on a base the finish job knows apart from the agent. That base is the pull request's head, the spec branch's tip or `main`, read from the event or by the prepare job. It refuses any agent commit that changes `.github/`. A workflow file on a pushed branch runs with the repository's secrets on that branch's own `push` and `pull_request` events, so pushing one would hand the agent the PAT. A person makes those changes. Then `agent-push` pushes the commit by its hash. A failed agent job pushes nothing, and the finish job still labels and reports.

The finish job never runs `npm run check` again, because that would run the agent's code beside the token. The check passed in the agent job, which the agent controls, so a person reads the pull request before it merges.

Explore and the hunters list their input in a job of their own, and act on the agent's plan in an apply job. The merger's three jobs live in `agent-merge-pr.yml`, which `agent-merge.yml` calls with the concurrency group `agent-pr-<n>`, so the group holds across all three. Implement PR sets that group on the whole workflow, with the same condition as its first job.
