# Every text file is LF in a checkout, whatever a clone's `core.autocrlf` says:
# prettier checks for LF, and `npm run check` compares each `skills.ts` byte for
# byte.
* text=auto eol=lf

# Each agent's skills keep the bytes they were fetched with, since `skills.ts`
# holds them exactly and an agent reads them as written.
src/agents/*/.agents/** -text
