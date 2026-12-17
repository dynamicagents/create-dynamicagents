# The `Dockerfile`'s build context is this directory, so every deploy would
# otherwise hand the image hundreds of megabytes of node_modules before running
# a single instruction. Everything is ignored, and exactly what a COPY needs is
# let back in: the daemons `scripts/build-daemon.mjs` writes before the build.
*
!container/*.mjs
