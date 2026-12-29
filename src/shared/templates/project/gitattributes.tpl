# Every text file is LF in a checkout, whatever a clone's `core.autocrlf` says:
# $when agents
# prettier checks for LF, and `npm run check` compares each `skills.ts` byte for
# byte.
# $end
# $when !agents
# prettier checks for LF.
# $end
* text=auto eol=lf
# $when agents

# Each agent's skills keep the bytes they were fetched with, since `skills.ts`
# holds them exactly and an agent reads them as written.
src/agents/*/.agents/** -text
# $end
